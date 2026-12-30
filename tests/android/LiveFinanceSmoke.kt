package io.gestamax.app

import org.json.JSONObject
import org.json.JSONArray
import org.json.JSONTokener
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

// Execução manual exclusivamente no GestaMax-dev. Fixture privada e descartável.
private class FinanceMemory : RefreshStore {
    private var token:String?=null
    override fun read()=token
    override fun save(value:String){token=value}
    override fun clear(){token=null}
}
private fun json(vararg pairs:Pair<String,Any>)=JSONObject().apply{pairs.forEach{put(it.first,it.second)}}
private fun array(a:JSONArray)=List(a.length()){a.getJSONObject(it)}

// Adaptador exclusivo do teste desktop em ambientes onde Java não alcança o HTTPS.
private class FinanceCurlTransport(private val key:String):DevTransport {
    override fun call(path:String,method:String,token:String?,body:JSONObject?):Any? {
        require(path.startsWith("/auth/v1/")||path.startsWith("/rest/v1/"))
        val args=mutableListOf("curl","--silent","--show-error","--max-time","35","--proto","=https","--request",method,
            "--header","apikey: $key","--header","Accept: application/json","--header","Cache-Control: no-store","--write-out","\n%{http_code}")
        if(method=="GET")args.addAll(listOf("--retry","2","--retry-delay","1"))
        token?.let{args.addAll(listOf("--header","Authorization: Bearer $it"))}
        body?.let{args.addAll(listOf("--header","Content-Type: application/json","--data-binary","@-"))}
        args.add(SupabaseTransport.BASE+path)
        val proc=ProcessBuilder(args).redirectError(ProcessBuilder.Redirect.DISCARD).start()
        proc.outputStream.use{if(body!=null)it.write(body.toString().toByteArray())}
        val raw=proc.inputStream.bufferedReader().use{it.readText()}
        if(proc.waitFor()!=0)throw AuthFailure("NETWORK_ERROR")
        val status=raw.substringAfterLast('\n').toIntOrNull()?:throw AuthFailure("INVALID_RESPONSE")
        if(status !in 200..299)throw AuthFailure(when(status){400,422->"REJECTED";401->"UNAUTHORIZED";403->"ACCESS_DENIED";409->"CONFLICT";429->"RATE_LIMIT";else->"SERVICE_UNAVAILABLE"})
        val payload=raw.substringBeforeLast('\n')
        return if(payload.isBlank())null else JSONTokener(payload).nextValue()
    }
}
// Fixtures distintas da demonstração. Os dados são removidos pelo operador após a execução.
fun main(args:Array<String>){
    require(args.size==1||(args.size==2&&args[1]=="--curl"))
    val f=JSONObject(File(args[0]).readText())
    val users=f.getJSONArray("test")
    val transport=if(args.size==2)FinanceCurlTransport(f.getString("key")) else SupabaseTransport(f.getString("key"))
    val clients=List(3){AuthService(transport,FinanceMemory())}
    val bridges=clients.map { a -> BridgeProtocol("live-p06",{method,p ->
        when(method){
            "auth.snapshot"->a.snapshot()
            "auth.logout"->json("remoteRevoked" to a.logout())
            "profile.create"->{a.createProfile(p.getString("name"));json("created" to true)}
            "workspace.create"->json("id" to a.createWorkspace(p.getString("name"),p.getString("kind")))
            "invite.create"->json("id" to a.invite(p.getString("workspace"),p.getString("email")))
            "invite.accept"->json("id" to a.accept(p.getString("invite")))
            else->a.accessRequest(method,p)
        }
    },true){} }
    var passes=0
    fun ok(label:String,value:Boolean){check(value){label};println("PASS: $label");passes++}
    fun request(i:Int,m:String,p:JSONObject=JSONObject())=JSONObject(bridges[i].handle(json("v" to 1,"id" to "live","method" to m,"params" to p).toString()))
    fun good(i:Int,m:String,p:JSONObject=JSONObject()):JSONObject {val r=request(i,m,p);check(r.getBoolean("ok")){"$m: "+r.optJSONObject("error")?.optString("code")};return r.getJSONObject("result")}
    fun deny(i:Int,m:String,p:JSONObject,code:String)=request(i,m,p).let{!it.getBoolean("ok")&&it.getJSONObject("error").getString("code")==code}
    val outsider=0;val owner=1;val holder=2
    try{
        for(i in clients.indices){
            val x=users.getJSONObject(i);clients[i].login(x.getString("email"),x.getString("password"))
            val s=good(i,"auth.snapshot")
            ok("JWT real $i",s.getString("state") in setOf("ready","profileRequired"))
            if(s.getString("state")=="profileRequired")good(i,"profile.create",json("name" to "P06 teste $i"))
        }
        val w=good(owner,"workspace.create",json("name" to "P06 live fixture","kind" to "family")).getString("id")
        val inv=good(owner,"invite.create",json("workspace" to w,"email" to users.getJSONObject(holder).getString("email"))).getString("id")
        good(holder,"invite.accept",json("invite" to inv))
        fun rows(i:Int,kind:String,account:String="")=array(good(i,"access.list",json("workspace" to w,"account" to account,"kind" to kind,"cursor" to "")).getJSONArray("rows"))
        val h=rows(owner,"members").single{it.getString("member_role")=="member"}.getString("member_id")
        fun create(kind:String,cents:String)=json("workspace" to w,"holder" to h,"name" to "P06 $kind","kind" to kind,"cents" to cents,"date" to "2026-12-30","institution" to "","note" to "","closing" to if(kind=="credit_card")"25" else "", "due" to if(kind=="credit_card")"5" else "", "limit" to if(kind=="credit_card")"100000" else "")
        val a=good(owner,"finance.account.create",create("checking","12345")).getString("id")
        ok("centavos exatos DTO",rows(holder,"financial_accounts").single().getLong("opening_cents")==12345L)
        ok("isolamento conta outsider",rows(outsider,"financial_accounts").isEmpty())
        ok("membro não cria conta",deny(holder,"finance.account.create",create("cash","0"),"ACCESS_DENIED"))
        ok("centavo inválido rejeitado",deny(owner,"finance.account.create",create("cash","1.23"),"INVALID_PARAMS"))
        val card=good(owner,"finance.account.create",create("credit_card","0")).getString("id")
        ok("cartão separado",rows(holder,"credit_cards").single().getString("account_id")==card)
        fun config(rev:String,day:String)=json("workspace" to w,"account" to card,"revision" to rev,"closing" to day,"due" to "7","limit" to "22222")
        ok("owner não edita cartão de outro titular",deny(owner,"finance.card.update",config("1","20"),"ACCESS_DENIED"))
        ok("titular edita cartão",good(holder,"finance.card.update",config("1","20")).getString("id")==card)
        ok("configuração retornada sem arredondar",rows(holder,"credit_cards").single().let{it.getInt("closing_day")==20&&it.getLong("credit_limit_cents")==22222L})
        ok("revisão obsoleta rejeitada",deny(holder,"finance.card.update",config("1","21"),"REJECTED"))
        ok("dia 32 rejeitado pela bridge",deny(holder,"finance.card.update",config("2","32"),"INVALID_PARAMS"))
        val update=json("workspace" to w,"account" to a,"revision" to "1","name" to "Conta editada","institution" to "","note" to "","archived" to "true")
        ok("titular arquiva sem perder base",good(holder,"finance.account.update",update).getString("id")==a&&rows(holder,"financial_accounts").single{it.getString("id")==a}.let{!it.isNull("archived_at")&&it.getLong("opening_cents")==12345L})
        val cat=json("workspace" to w,"parent" to "","direction" to "expense","name" to "Moradia","description" to "","bucket" to "fixed_expense","date" to "2026-01-01")
        val category=good(owner,"finance.category.create",cat).getString("id")
        val v=rows(holder,"category_versions").single().getString("id")
        val version=json("workspace" to w,"category" to category,"previous" to v,"name" to "Habitação","description" to "","bucket" to "fixed_expense","date" to "2026-12-01","enabled" to "false")
        good(owner,"finance.category.version",version)
        ok("categoria inativa conserva versões",rows(holder,"category_versions").size==2&&rows(holder,"category_versions").single{it.getString("id")==v}.getString("valid_until")=="2026-12-01")
        ok("membro não cria categoria",deny(holder,"finance.category.create",cat,"ACCESS_DENIED"))
        ok("outsider não lê categorias",rows(outsider,"category_versions").isEmpty())
        ok("bridge não expõe tokens",!good(owner,"auth.snapshot").toString().contains("access_token"))
        for(i in clients.indices)ok("logout real $i",good(i,"auth.logout").getBoolean("remoteRevoked")&&!clients[i].hasSession())
    }finally{clients.forEach{try{it.logout()}catch(_:Exception){}}}
    println("PASS count: $passes")
}
