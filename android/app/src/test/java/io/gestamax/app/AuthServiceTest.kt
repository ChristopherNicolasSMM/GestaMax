package io.gestamax.app

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class AuthServiceTest {
    private val uid="00000000-0000-4000-8000-000000000001"
    private val workspace="10000000-0000-4000-8000-000000000001"
    private class Memory : RefreshStore {
        var token: String?=null
        override fun read()=token
        override fun save(value:String){token=value}
        override fun clear(){token=null}
    }
    private class Fake(val handler:(String,String,String?,JSONObject?)->Any?) : DevTransport {
        override fun call(path:String,method:String,token:String?,body:JSONObject?)=handler(path,method,token,body)
    }
    private fun session(refresh:String="refresh-one",access:String="access-one",id:String=uid,seconds:Long=3600,email:String="test@example.invalid")=
        JSONObject().put("access_token",access).put("refresh_token",refresh).put("expires_in",seconds).put("user",JSONObject().put("id",id).put("email",email))
    private fun deny(code:String,execute:()->Unit){
        try{execute();fail("expected "+code)}catch(e:AuthFailure){assertEquals(code,e.code)}
    }
    @Test fun refreshRotatesAndLogoutClears(){
        var now=100L;val store=Memory()
        var refreshes=0
        val service=AuthService(Fake{path,_,token,body->when{
            path.endsWith("password")->session()
            path.endsWith("refresh_token")->{assertEquals("refresh-one",body!!.getString("refresh_token"));refreshes++;session("refresh-two","access-two")}
            path.endsWith("/user")->{assertEquals("access-two",token);JSONObject().put("id",uid).put("email_confirmed_at","2026-01-01")}
            path.contains("profiles?")->JSONArray()
            path.contains("logout")->{assertEquals("access-two",token);null}
            else->error("unexpected")
        }},store){now}
        service.login("test@example.invalid","fake-password")
        assertEquals("refresh-one",store.token)
        now+=3550
        assertEquals("profileRequired",service.snapshot().getString("state"))
        assertEquals("refresh-two",store.token)
        assertEquals(1,refreshes)
        assertTrue(service.logout());assertNull(store.token)
        assertEquals("signedOut",service.snapshot().getString("state"))
    }
    @Test fun restoredSessionUsesRefreshAndInvalidRefreshClears(){
        val store=Memory().apply{token="old-refresh"}
        val service=AuthService(Fake{path,_,_,_->assertTrue(path.endsWith("refresh_token"));throw AuthFailure("REJECTED")},store)
        deny("REJECTED"){service.snapshot()}
        assertNull(store.token);assertEquals("signedOut",service.snapshot().getString("state"))
    }
    @Test fun networkDoesNotExposeCachedDataAndLogoutClears(){
        val store=Memory().apply{token="old-refresh"}
        val service=AuthService(Fake{_,_,_,_->throw AuthFailure("NETWORK_ERROR")},store)
        deny("NETWORK_ERROR"){service.snapshot()}
        assertEquals("old-refresh",store.token)
        assertFalse(service.logout());assertNull(store.token)
    }
    @Test fun snapshotReturnsOnlyAllowlistedFields(){
        val store=Memory()
        val service=AuthService(Fake{path,_,_,_->when{
            path.endsWith("password")->session()
            path.endsWith("/user")->JSONObject().put("id",uid).put("email_confirmed_at","confirmed").put("email","private@example.invalid")
            path.contains("profiles?")->JSONArray().put(JSONObject().put("id",uid).put("display_name","Synthetic"))
            path.contains("members?")->JSONArray().put(JSONObject().put("workspace_id",workspace).put("role","owner").put("profile_id",uid))
            path.contains("workspaces?")->JSONArray().put(JSONObject().put("id",workspace).put("name","A").put("kind","family").put("secret","ignored"))
            path.endsWith("my_invites")->JSONArray()
            else->error("unexpected")
        }},store)
        service.login("test@example.invalid","fake-password")
        val view=service.snapshot()
        assertEquals("ready",view.getString("state"))
        assertEquals("owner",view.getJSONArray("workspaces").getJSONObject(0).getString("role"))
        assertFalse(view.toString().contains("private@example.invalid"))
        assertFalse(view.toString().contains("refresh-one"))
        assertFalse(view.toString().contains("ignored"))
    }
    @Test fun recoveryNeverPersistsToken(){
        val store=Memory()
        val service=AuthService(Fake{path,method,token,body->when{
            path.endsWith("/verify")->{assertEquals("recovery",body!!.getString("type"));session()}
            path.endsWith("/user")->{assertEquals("PUT",method);assertEquals("access-one",token);assertEquals("new-password",body!!.getString("password"));null}
            path.contains("logout")->null
            else->error("unexpected")
        }},store)
        service.reset("test@example.invalid","123456","new-password")
        assertNull(store.token);assertFalse(service.hasSession())
    }
    @Test fun recoveryRejectsMismatchedIdentityBeforePasswordChange(){
        val store=Memory()
        var calls=0;var logout=false
        val service=AuthService(Fake{path,_,token,_->when{
            path.endsWith("/verify")->session(email="other@example.invalid")
            path.endsWith("logout?scope=local")->{assertEquals("access-one",token);logout=true;null}
            else->{calls++;error("password mutation or unrelated request")}
        }},store)
        deny("VERIFICATION_IDENTITY_MISMATCH"){service.reset("test@example.invalid","123456","new-password")}
        assertEquals(0,calls);assertTrue(logout);assertNull(store.token);assertFalse(service.hasSession())
    }
    @Test fun confirmationRejectsMismatchedIdentityAndDoesNotPersist(){
        val store=Memory();var logout=false
        val service=AuthService(Fake{path,_,token,_->when{
            path.endsWith("/verify")->session(email="other@example.invalid")
            path.endsWith("logout?scope=local")->{assertEquals("access-one",token);logout=true;null}
            else->error("unexpected")
        }},store)
        deny("VERIFICATION_IDENTITY_MISMATCH"){service.confirm("test@example.invalid","123456")}
        assertTrue(logout);assertNull(store.token);assertFalse(service.hasSession())
    }
    @Test fun confirmationMatchesNormalizedAddress(){
        val store=Memory()
        val service=AuthService(Fake{path,_,_,_->assertTrue(path.endsWith("/verify"));session(email="TEST@example.invalid")},store)
        service.confirm(" Test@Example.Invalid ","123456")
        assertEquals("refresh-one",store.token)
    }
    @Test fun signupWithoutSessionAndRejectUnsafeLink(){
        val store=Memory()
        val service=AuthService(Fake{path,_,_,_->assertTrue(path.endsWith("signup"));JSONObject().put("id",uid)},store)
        assertFalse(service.register("test@example.invalid","fake-password"));assertNull(store.token)
        deny("INVALID_CODE"){AuthInput.verification("test@example.invalid","https://evil.example/auth/v1/verify?token=abcdefghijklmnopqrstuvwxyz&type=recovery",true)}
        deny("INVALID_CODE"){AuthInput.verification("test@example.invalid","https://"+SupabaseTransport.HOST+"/auth/v1/verify?token=abcdefghijklmnopqrstuvwxyz&type=signup",true)}
        val data=AuthInput.verification("test@example.invalid","https://"+SupabaseTransport.HOST+"/auth/v1/verify?token=abcdefghijklmnopqrstuvwxyz&type=recovery",true)
        assertEquals("abcdefghijklmnopqrstuvwxyz",data.getString("token_hash"))
        assertEquals("recovery",data.getString("type"))
    }
    @Test fun unconfirmedUserCannotEnter(){
        val store=Memory()
        val service=AuthService(Fake{path,_,_,_->when{
            path.endsWith("password")->session()
            path.endsWith("/user")->JSONObject().put("id",uid).put("email_confirmed_at",JSONObject.NULL)
            else->error("unexpected")
        }},store)
        service.login("test@example.invalid","fake-password")
        deny("UNAUTHORIZED"){service.snapshot()};assertNull(store.token)
    }
}
