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


// Teste manual sobre a mesma fixture temporária P08, após LiveSettlementsSmoke.
fun main(args:Array<String>){
    require(args.size==1)
    val f=JSONObject(File(args[0]).readText());val u=f.getJSONArray("test").getJSONObject(0)
    require(u.getString("email").matches(Regex("p06-[a-f0-9-]{36}@example[.]invalid")))
    val a=AuthService(EntryCurlTransport(f.getString("key")),EntryMemory())
    val b=BridgeProtocol("live-p09",{method,p->when(method){
        "auth.snapshot"->a.snapshot()
        "auth.logout"->json("remoteRevoked" to a.logout())
        else->a.accessRequest(method,p)
    }},true){}
    var passes=0
    fun ok(label:String,value:Boolean){check(value){label};println("PASS: "+label);passes++}
    fun good(m:String,p:JSONObject=JSONObject()):JSONObject{
        val r=JSONObject(b.handle(json("v" to 1,"id" to "live","method" to m,"params" to p).toString()));check(r.getBoolean("ok")){m+":"+r.optJSONObject("error")?.optString("code")};return r.getJSONObject("result")
    }
    try{
        a.login(u.getString("email"),u.getString("password"))
        val w=array(good("auth.snapshot").getJSONArray("workspaces")).single().getString("id");check(w==f.getString("workspace"))
        fun rows(k:String,scope:String="")=array(good("access.list",json("workspace" to w,"account" to scope,"kind" to k,"cursor" to "")).getJSONArray("rows"))
        val income=rows("entries").single{it.getString("kind")=="income"};val e=income.getString("id");val account=income.getString("destination_id")
        val c=json("workspace" to w,"entry" to e,"id" to java.util.UUID.randomUUID().toString(),"body" to "Fixture P09")
        ok("comment RPC",good("finance.entry.comment",c).getString("id")==c.getString("id"))
        ok("comment retry",good("finance.entry.comment",c).getString("id")==c.getString("id"))
        ok("comment read",rows("entry_comments",e).single().getString("body")=="Fixture P09")
        ok("history",rows("financial_audit",e).size==4)
        ok("ledger exact",rows("account_statement",account).let{it.size==4&&it.first().getString("balance_cents")=="7500"})
        ok("monthly summary",rows("month_summary","2026-12").single().let{it.getString("closing_cents")=="262500"&&it.getString("income_cents")=="0"&&it.getString("transfer_cents")=="0"})
        ok("logout real",good("auth.logout").getBoolean("remoteRevoked"))
    }finally{try{a.logout()}catch(_:Exception){}}
    println("PASS count: $passes")
}
