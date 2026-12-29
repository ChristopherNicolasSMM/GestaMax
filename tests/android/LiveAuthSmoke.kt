package io.gestamax.app

import org.json.JSONObject
import java.io.File

// DEV ONLY: preconfirmed synthetic users with no profiles. No credentials printed.
private class MemoryRefresh : RefreshStore {
    var token:String?=null
    override fun read()=token
    override fun save(value:String){token=value}
    override fun clear(){token=null}
}
fun main(args:Array<String>){
    require(args.size==1)
    val fixture=JSONObject(File(args[0]).readText())
    val users=fixture.getJSONArray("users")
    val ownerId=AuthInput.uuid(users.getString(0))
    val guestId=AuthInput.uuid(users.getString(1))
    val ownerEmail="p04b-$ownerId@example.invalid"
    val guestEmail="p04b-$guestId@example.invalid"
    val password=fixture.getString("password")
    val transport=SupabaseTransport(fixture.getString("key"))
    val ownerStore=MemoryRefresh();val guestStore=MemoryRefresh()
    var clock=System.currentTimeMillis()/1000
    val owner=AuthService(transport,ownerStore){clock}
    val guest=AuthService(transport,guestStore){clock}
    var passes=0
    fun ok(label:String,value:Boolean){check(value){label};println("PASS: $label");passes++}
    try{
        owner.login(ownerEmail,password)
        ok("Kotlin real login owner",ownerStore.token!=null)
        ok("profile required",owner.snapshot().getString("state")=="profileRequired")
        owner.createProfile("P04B synthetic owner")
        ok("profile created",owner.snapshot().getString("state")=="ready")
        val w=owner.createWorkspace("P04B HTTP synthetic $ownerId","family")
        val ownerWorkspaces=owner.snapshot().getJSONArray("workspaces")
        ok("owner workspace authorized",ownerWorkspaces.length()==1&&ownerWorkspaces.getJSONObject(0).getString("id")==w)
        val invite=owner.invite(w,guestEmail)
        guest.login(guestEmail,password)
        ok("guest real login",guestStore.token!=null)
        guest.createProfile("P04B synthetic guest")
        val before=guest.snapshot()
        ok("guest has no workspace before acceptance",before.getJSONArray("workspaces").length()==0)
        ok("invite received",before.getJSONArray("invites").getJSONObject(0).getString("id")==invite)
        ok("accept invite",guest.accept(invite)==w)
        val after=guest.snapshot()
        ok("guest ordinary member",after.getJSONArray("workspaces").getJSONObject(0).getString("role")=="member")
        ok("accepted invite removed",after.getJSONArray("invites").length()==0)
        // Clock injection advances local refresh threshold only, not server JWT expiry.
        val old=guestStore.token
        clock+=7200
        ok("real refresh after local clock advance",guest.snapshot().getString("state")=="ready")
        ok("refresh token rotated",old!=guestStore.token&&guestStore.token!=null)
        ok("guest logout",guest.logout()&&guestStore.token==null)
        ok("owner logout",owner.logout()&&ownerStore.token==null)
    }finally{
        try{owner.logout()}catch(_:Exception){}
        try{guest.logout()}catch(_:Exception){}
    }
    println("PASS count: $passes")
}
