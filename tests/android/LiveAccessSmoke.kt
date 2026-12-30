package io.gestamax.app

import org.json.JSONObject
import org.json.JSONArray
import org.json.JSONTokener
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

// Execução manual exclusivamente no GestaMax-dev. Fixture privada e descartável.
private class AccessMemory : RefreshStore {
    private var token:String?=null
    override fun read()=token
    override fun save(value:String){token=value}
    override fun clear(){token=null}
}
private fun json(vararg pairs:Pair<String,Any>)=JSONObject().apply{pairs.forEach{put(it.first,it.second)}}
private fun array(a:JSONArray)=List(a.length()){a.getJSONObject(it)}

// Adaptador exclusivo do teste desktop em ambientes onde Java não alcança o HTTPS.
private class CurlDevTransport(private val key:String):DevTransport {
    override fun call(path:String,method:String,token:String?,body:JSONObject?):Any? {
        require(path.startsWith("/auth/v1/")||path.startsWith("/rest/v1/"))
        val args=mutableListOf("curl","--silent","--show-error","--max-time","20","--proto","=https","--request",method,
            "--header","apikey: $key","--header","Accept: application/json","--header","Cache-Control: no-store","--write-out","\n%{http_code}")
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
fun main(args:Array<String>){
    require(args.size==1||(args.size==2&&args[1]=="--curl"))
    val f=JSONObject(File(args[0]).readText())
    val users=f.getJSONArray("users")
    val members=f.getJSONArray("members")
    val w=f.getJSONArray("workspaces").getString(0)
    val z=f.getJSONArray("workspaces").getString(1)
    val account=f.getString("scope")
    val transport=if(args.size==2)CurlDevTransport(f.getString("key")) else SupabaseTransport(f.getString("key"))
    println("Transport: "+if(args.size==2)"curl test adapter" else "native HTTPS")
    val clients=List(5){AuthService(transport,AccessMemory())}
    var passes=0
    fun ok(label:String,value:Boolean){check(value){label};println("PASS: $label");passes++}
    fun protocol(i:Int)=BridgeProtocol("live-dev", { method,p ->
        val a=clients[i]
        when(method){
            "auth.snapshot"->a.snapshot()
            "auth.logout"->json("remoteRevoked" to a.logout())
            "invite.create"->json("id" to a.invite(p.getString("workspace"),p.getString("email")))
            "invite.accept"->json("id" to a.accept(p.getString("invite")))
            else->a.accessRequest(method,p)
        }
    },true){}
    val bridges=List(5){protocol(it)}
    fun request(i:Int,method:String,p:JSONObject=JSONObject()):JSONObject =
        JSONObject(bridges[i].handle(json("v" to 1,"id" to "live","method" to method,"params" to p).toString()))
    fun good(i:Int,method:String,p:JSONObject=JSONObject()):JSONObject {
        val r=request(i,method,p)
        check(r.getBoolean("ok")){"$method failed: "+r.optJSONObject("error")?.optString("code")}
        return r.getJSONObject("result")
    }
    fun params(op:String,vararg values:Pair<String,String>)=JSONObject().apply {
        AccessContract.fields.getValue("access.change").forEach{put(it,"")}
        put("workspace",w);put("action",op);values.forEach{put(it.first,it.second)}
    }
    fun mutate(i:Int,op:String,vararg values:Pair<String,String>)=good(i,"access.change",params(op,*values)).getString("id")
    fun denied(i:Int,op:String,code:String,vararg values:Pair<String,String>)=
        request(i,"access.change",params(op,*values)).let{!it.getBoolean("ok")&&it.getJSONObject("error").getString("code")==code}
    fun rows(i:Int,kind:String,scope:String="",workspace:String=w,cursor:String="")=array(good(i,"access.list",json("workspace" to workspace,"account" to scope,"kind" to kind,"cursor" to cursor)).getJSONArray("rows"))
    fun effective(i:Int)=rows(i,"effective",account)
    fun roles(i:Int)=array(good(i,"auth.snapshot").getJSONArray("workspaces"))
    val owner=0;val admin=1;val holder=2;val member=3;val outsider=4
    val adminId=members.getString(admin);val holderId=members.getString(holder)
    val memberId=members.getString(member);val outsiderId=members.getString(outsider)
    try {
        for(i in clients.indices){
            clients[i].login("p05-"+users.getString(i)+"@example.invalid",f.getString("password"))
            val r=good(i,"auth.snapshot")
            ok("JWT real + perfil sintético "+i,r.getString("state")=="ready"&&r.getJSONArray("workspaces").length()==1)
            ok("bridge sem tokens "+i,!r.has("access_token")&&!r.has("refresh_token"))
        }
        ok("isolamento workspace B",roles(outsider).single().getString("id")==z&&rows(outsider,"members").isEmpty()&&rows(outsider,"accounts").isEmpty())
        ok("roster autorizado e sem email",rows(admin,"members").size==4&&rows(admin,"members").none{it.has("email")||it.has("invited_email")})
        ok("membro não lê roster",rows(member,"members").isEmpty())
        ok("admin não promove",denied(admin,"member_role","ACCESS_DENIED","subject" to memberId,"role" to "admin"))
        ok("owner promove",mutate(owner,"member_role","subject" to memberId,"role" to "admin")==memberId&&roles(member).single().getString("role")=="admin")
        ok("owner rebaixa com JWT original",mutate(owner,"member_role","subject" to memberId,"role" to "member")==memberId&&roles(member).single().getString("role")=="member")
        ok("titular ativo protegido",denied(admin,"member_revoke","REJECTED","subject" to holderId))
        ok("D01 admin leitura sem escrita ou comentário",effective(admin).single().let{it.getBoolean("can_read")&&!it.getBoolean("can_write")&&!it.getBoolean("can_comment")})
        ok("membro sem grant não infere escopo",effective(member).isEmpty()&&rows(member,"accounts").isEmpty())
        ok("admin não auto concede",denied(admin,"grant_user","ACCESS_DENIED","subject" to adminId,"account" to account,"write" to "true","comment" to "true"))
        val invite=good(owner,"invite.create",json("workspace" to w,"email" to "p05-"+users.getString(outsider)+"@example.invalid")).getString("id")
        ok("convite pendente DTO",rows(admin,"invites").any{it.getString("invite_id")==invite})
        ok("cancelar convite real",good(owner,"invite.cancel",json("workspace" to w,"invite" to invite)).getBoolean("updated")&&rows(admin,"invites").none{it.getString("invite_id")==invite})
        val g=mutate(admin,"group_create","name" to "P05 live group")
        ok("grupo visível DTO",rows(admin,"groups").any{it.getString("id")==g})
        ok("grupo não cruza ambientes",denied(admin,"group_member","ACCESS_DENIED","subject" to g,"member" to outsiderId,"active" to "true"))
        ok("associação real",mutate(admin,"group_member","subject" to g,"member" to memberId,"active" to "true")==g&&rows(admin,"associations").any{it.getString("group_id")==g&&it.getString("member_id")==memberId})
        ok("concessão direta",mutate(holder,"grant_user","subject" to memberId,"account" to account,"write" to "true","comment" to "false")==memberId&&effective(member).single().getBoolean("can_write"))
        ok("DTO direto",rows(holder,"direct",account).single().getString("member_id")==memberId)
        ok("revogação direta JWT original",mutate(holder,"revoke_user","subject" to memberId,"account" to account)==memberId&&effective(member).isEmpty())
        val rev=rows(holder,"targets_group",account).single{it.getString("subject_id")==g}.getLong("group_revision").toString()
        ok("concessão por grupo",mutate(holder,"grant_group","subject" to g,"account" to account,"write" to "false","comment" to "true","revision" to rev)==g&&effective(member).single().let{it.getBoolean("can_comment")&&!it.getBoolean("can_write")})
        ok("DTO herdado",rows(holder,"inherited",account).single().getString("group_id")==g)
        // Requisições simultâneas de clientes independentes. Qualquer ordem de commit deve terminar sem grant antigo ativo.
        val changed=CompletableFuture.supplyAsync{mutate(admin,"group_member","subject" to g,"member" to adminId,"active" to "true")}
        val regrant=CompletableFuture.supplyAsync{request(holder,"access.change",params("grant_group","subject" to g,"account" to account,"write" to "false","comment" to "true","revision" to rev))}
        ok("alteração concorrente de grupo",changed.get(30,TimeUnit.SECONDS)==g)
        val result=regrant.get(30,TimeUnit.SECONDS)
        ok("regrant concorrente retorna resultado permitido",result.getBoolean("ok")||result.getJSONObject("error").getString("code")=="REJECTED")
        ok("revisão antiga nunca continua ativa",effective(member).isEmpty()&&rows(member,"accounts").isEmpty())
        ok("revisão obsoleta negada",denied(holder,"grant_group","REJECTED","subject" to g,"account" to account,"write" to "false","comment" to "true","revision" to rev))
        val fresh=rows(holder,"targets_group",account).single{it.getString("subject_id")==g}.getLong("group_revision").toString()
        ok("nova revisão aprovada",mutate(holder,"grant_group","subject" to g,"account" to account,"write" to "false","comment" to "true","revision" to fresh)==g&&effective(member).single().getBoolean("can_comment"))
        ok("auditoria administrativa segregada",rows(admin,"audit").isNotEmpty()&&rows(admin,"audit").all{it.isNull("account_id")})
        ok("auditoria do titular segregada",rows(holder,"audit").isNotEmpty()&&rows(holder,"audit").all{it.getString("account_id")==account})
        ok("auditoria de estranho vazia",rows(outsider,"audit").isEmpty())
        ok("revogar membro com JWT já emitido",mutate(admin,"member_revoke","subject" to memberId)==memberId&&roles(member).isEmpty()&&effective(member).isEmpty())
        val profile=request(holder,"profile.update",json("name" to "P05 live holder edited"))
        if(profile.getBoolean("ok"))ok("perfil PATCH real",good(holder,"auth.snapshot").getString("displayName")=="P05 live holder edited")
        else {
            // java.net.HttpURLConnection de desktop pode rejeitar PATCH localmente; não declarar sucesso Android.
            check(profile.getJSONObject("error").getString("code")=="NETWORK_ERROR"){"profile.update unexpected failure"}
            println("PENDING: PATCH de perfil não concluído no transporte JVM")
        }
        for(i in clients.indices)ok("logout real "+i,good(i,"auth.logout").getBoolean("remoteRevoked")&&!clients[i].hasSession())
    }finally{clients.forEach{try{it.logout()}catch(_:Exception){}}}
    println("PASS count: $passes")
}
