package io.gestamax.app

import org.json.JSONObject
import org.json.JSONArray
import org.json.JSONTokener
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

// Execução manual exclusivamente no GestaMax-dev. Fixture privada e descartável.
private class EntryMemory : RefreshStore {
    private var token:String?=null
    override fun read()=token
    override fun save(value:String){token=value}
    override fun clear(){token=null}
}
private fun json(vararg pairs:Pair<String,Any>)=JSONObject().apply{pairs.forEach{put(it.first,it.second)}}
private fun array(a:JSONArray)=List(a.length()){a.getJSONObject(it)}

// Adaptador exclusivo do teste desktop em ambientes onde Java não alcança o HTTPS.
private class EntryCurlTransport(private val key:String):DevTransport {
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
// Executar somente sobre usuário temporário pré-semeado P07, nunca demo.
fun main(args:Array<String>){
    require(args.size in 1..2)
    val f=JSONObject(File(args[0]).readText())
    val u=f.getJSONArray("test").getJSONObject(0)
    require(u.getString("email").matches(Regex("p06-[a-f0-9-]{36}@example[.]invalid")))
    val transport=if(args.size==2)EntryCurlTransport(f.getString("key")) else SupabaseTransport(f.getString("key"))
    val a=AuthService(transport,EntryMemory())
    val b=BridgeProtocol("live-p07",{method,p -> when(method){
        "auth.snapshot"->a.snapshot()
        "auth.logout"->json("remoteRevoked" to a.logout())
        else->a.accessRequest(method,p)
    }},true){}
    var passes=0
    fun ok(label:String,value:Boolean){check(value){label};println("PASS: $label");passes++}
    fun request(m:String,p:JSONObject=JSONObject()):JSONObject=JSONObject(b.handle(json("v" to 1,"id" to "live","method" to m,"params" to p).toString()))
    fun good(m:String,p:JSONObject=JSONObject()):JSONObject{val r=request(m,p);check(r.getBoolean("ok")){m+":"+r.optJSONObject("error")?.optString("code")};return r.getJSONObject("result")}
    try{
        a.login(u.getString("email"),u.getString("password"))
        val w=array(good("auth.snapshot").getJSONArray("workspaces")).single{it.getString("kind")=="personal"}.getString("id")
        fun rows(k:String)=array(good("access.list",json("workspace" to w,"account" to "","kind" to k,"cursor" to "")).getJSONArray("rows"))
        val entries=rows("entries")
        ok("3 lançamentos reais do seed",entries.size==3)
        ok("tipos reais",entries.map{it.getString("kind")}.toSet()==setOf("income","expense","transfer"))
        val income=entries.single{it.getString("kind")=="income"}
        ok("centavos exatos",income.getLong("amount_cents")==320000L)
        ok("previsto sem liquidação",entries.all{it.getString("status")=="planned"})
        val cat=rows("category_versions").single{it.getString("id")==income.getString("category_version_id")}.getString("category_id")
        val p=json("workspace" to w,"id" to income.getString("id"),"revision" to income.getLong("revision").toString(),"kind" to "income","name" to "Renda teste","cents" to "321234","source" to "","destination" to income.getString("destination_id"),"category" to cat,"competence" to income.getString("competence"),"due" to income.getString("due_date"),"note" to "Teste temporário")
        ok("edição pela bridge",good("finance.entry.save",p).getString("id")==income.getString("id"))
        ok("retry sem duplicar",good("finance.entry.save",p).getString("id")==income.getString("id"))
        ok("revisão e valor persistidos",rows("entries").single{it.getString("id")==income.getString("id")}.let{it.getLong("revision")==2L&&it.getLong("amount_cents")==321234L})
        p.put("cents","0")
        ok("centavos inválidos rejeitados",request("finance.entry.save",p).let{!it.getBoolean("ok")&&it.getJSONObject("error").getString("code")=="INVALID_PARAMS"})
        ok("logout real",good("auth.logout").getBoolean("remoteRevoked"))
    }finally{try{a.logout()}catch(_:Exception){}}
    println("PASS count: $passes")
}
