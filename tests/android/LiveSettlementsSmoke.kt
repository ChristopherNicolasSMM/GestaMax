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

// Executar exclusivamente com fixture P08 temporária, nunca com a demonstração.
fun main(args:Array<String>){
    require(args.size==1)
    val f=JSONObject(File(args[0]).readText()); val u=f.getJSONArray("test").getJSONObject(0)
    require(u.getString("email").matches(Regex("p06-[a-f0-9-]{36}@example[.]invalid")))
    val a=AuthService(EntryCurlTransport(f.getString("key")),EntryMemory())
    val b=BridgeProtocol("live-p08",{method,p -> when(method){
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
        val w=array(good("auth.snapshot").getJSONArray("workspaces")).single().getString("id")
        check(w==f.getString("workspace"))
        fun rows(k:String,scope:String="")=array(good("access.list",json("workspace" to w,"account" to scope,"kind" to k,"cursor" to "")).getJSONArray("rows"))
        val income=rows("entries").single{it.getString("kind")=="income"}
        val transfer=rows("entries").single{it.getString("kind")=="transfer"}
        val e=income.getString("id");val t=transfer.getString("id");val acct=income.getString("destination_id");val dest=transfer.getString("destination_id")
        fun balance(id:String)=rows("account_balances").single{it.getString("account_id")==id}.getString("balance_cents")
        fun amount(id:String)=rows("entry_amounts").single{it.getString("entry_id")==id}
        fun event(entry:String,revision:String,action:String,principal:String="0",interest:String="0",discount:String="0",reversal:String="",reason:String="")=
            json("workspace" to w,"entry" to entry,"id" to java.util.UUID.randomUUID().toString(),"revision" to revision,"action" to action,"principal" to principal,"interest" to interest,"discount" to discount,"date" to "2026-12-30","reversal" to reversal,"reason" to reason)
        ok("saldo inicial",balance(acct)=="12500")
        val s=event(e,"1","settle","10000","10","5")
        ok("liquidação parcial",good("finance.entry.event",s).getString("id")==s.getString("id"))
        ok("saldo real",balance(acct)=="22505")
        ok("principal e caixa distintos",amount(e).let{it.getLong("remaining_cents")==310000L&&it.getString("cash_cents")=="10005"})
        ok("retry idempotente",good("finance.entry.event",s).getString("id")==s.getString("id")&&balance(acct)=="22505")
        ok("pagamento excedente rejeitado",!request("finance.entry.event",event(e,"2","settle","310001")).getBoolean("ok"))
        val r=event(e,"2","reverse",reversal=s.getString("id"),reason="Teste")
        good("finance.entry.event",r)
        ok("saldo restaurado",balance(acct)=="12500")
        ok("histórico retido",rows("entry_events",e).size==2)
        good("finance.entry.event",event(e,"3","cancel",reason="Teste"))
        ok("cancelamento zero pendente",amount(e).getLong("remaining_cents")==0L)
        good("finance.entry.event",event(t,"1","settle","5000"))
        ok("transferência atômica",balance(acct)=="7500"&&balance(dest)=="255000")
        ok("logout real",good("auth.logout").getBoolean("remoteRevoked"))
    }finally{try{a.logout()}catch(_:Exception){}}
    println("PASS count: $passes")
}
