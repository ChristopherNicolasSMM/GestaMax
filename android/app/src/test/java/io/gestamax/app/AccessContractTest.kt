package io.gestamax.app

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class AccessContractTest {
    private val workspace="10000000-0000-4000-8000-000000000001"
    private val subject="20000000-0000-4000-8000-000000000001"
    private val account="30000000-0000-4000-8000-000000000001"
    private fun change(action:String,vararg args:Pair<String,String>)=JSONObject().apply {
        AccessContract.fields.getValue("access.change").forEach{put(it,"")}
        put("workspace",workspace);put("action",action);args.forEach{put(it.first,it.second)}
    }
    private fun read(kind:String,acct:String="",cursor:String="")=JSONObject().put("workspace",workspace).put("kind",kind).put("account",acct).put("cursor",cursor)
    private fun reject(block:()->Unit){try{block();fail("expected invalid params")}catch(e:AuthFailure){assertEquals("INVALID_PARAMS",e.code)}}
    @Test fun grantGroupUsesExplicitRevisionAndFlags(){
        val result=AccessContract.execute("access.change",change("grant_group","subject" to subject,"account" to account,"revision" to "2","write" to "false","comment" to "true"),subject){path,method,body->
            assertEquals("/rest/v1/rpc/manage_access",path);assertEquals("POST",method)
            val b=body!!
            assertEquals(workspace,b.getString("p_workspace"));assertEquals(subject,b.getString("p_subject"))
            assertEquals(2L,b.getLong("p_revision"));assertTrue(b.getBoolean("p_read"));assertFalse(b.getBoolean("p_write"));assertTrue(b.getBoolean("p_comment"))
            assertFalse(b.has("p_name"));subject
        }
        assertEquals(subject,result.getString("id"))
    }
    @Test fun invalidActionsAndParametersNeverReachTransport(){
        val bad=listOf(change("sql"),change("member_role","subject" to subject,"role" to "owner"),
            change("grant_group","subject" to subject,"account" to account,"revision" to "0","write" to "false","comment" to "true"),
            change("group_create","name" to "Test","account" to account))
        bad.forEach{p->reject{AccessContract.execute("access.change",p,subject){_,_,_->error("unexpected transport")}}}
        reject{AccessContract.execute("access.list",read("groups",cursor="0&select=*"),subject){_,_,_->error("unexpected transport")}}
    }
    @Test fun fixedRestProjectionAndNoUnrequestedFields(){
        val r=AccessContract.execute("access.list",read("groups"),subject){path,method,_->
            assertTrue(AccessContract.allowedPath(path,method));assertTrue(path.contains("workspace_id=eq.$workspace"))
            JSONArray().put(JSONObject().put("id",subject).put("name","group").put("active",true).put("membership_revision",1).put("secret","private"))
        }
        assertFalse(r.toString().contains("private"));assertEquals("",r.getString("next"))
        assertFalse(AccessContract.allowedPath("/rest/v1/groups?select=*", "GET"))
        assertFalse(AccessContract.allowedPath("/rest/v1/profiles?id=eq.$subject&select=*", "PATCH"))
    }
    @Test fun profileUpdateOnlyOwnNameAndCancelUsesRpc(){
        AccessContract.execute("profile.update",JSONObject().put("name"," New "),subject){path,method,body->
            assertEquals("/rest/v1/profiles?id=eq.$subject",path);assertEquals("PATCH",method);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(setOf("display_name"),body!!.keys().asSequence().toSet());assertEquals("New",body.getString("display_name"));null
        }
        AccessContract.execute("invite.cancel",JSONObject().put("workspace",workspace).put("invite",subject),subject){path,method,body->
            assertEquals("/rest/v1/rpc/cancel_invite",path);assertEquals("POST",method);assertEquals(subject,body!!.getString("p_invite"));true
        }
    }
    @Test fun financeUsesCentsAndFixedRpc(){
        val p=JSONObject().put("workspace",workspace).put("holder",subject).put("name","Conta").put("kind","checking")
            .put("cents","12345").put("date","2026-12-30").put("institution","").put("note","").put("closing","").put("due","").put("limit","")
        AccessContract.execute("finance.account.create",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/create_financial_account",path)
            assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(12345L,body!!.getLong("p_opening_cents"))
            assertEquals("2026-12-30",body.getString("p_opening_date"))
            account
        }
        p.put("cents","1.01")
        reject{AccessContract.execute("finance.account.create",p,subject){_,_,_->error("unexpected transport")}}
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/create_financial_account","GET"))
    }
    @Test fun cardConfigurationClosedRpcAndExactCents(){
        val p=JSONObject().put("workspace",workspace).put("account",account).put("revision","1").put("closing","20").put("due","7").put("limit","22222")
        AccessContract.execute("finance.card.update",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/update_card_configuration",path)
            assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(22222L,body!!.getLong("p_limit_cents"))
            assertEquals(20,body.getInt("p_closing_day"))
            assertFalse(body.has("p_name"))
            account
        }
        p.put("closing","32")
        reject{AccessContract.execute("finance.card.update",p,subject){_,_,_->error("unexpected transport")}}
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/update_card_configuration","GET"))
    }
    @Test fun entryUsesExactCentsAndFixedRpc(){
        val p=JSONObject().put("workspace",workspace).put("id",subject).put("revision","0").put("kind","income").put("name","Receita")
           .put("cents","12345").put("source","").put("destination",account).put("category",subject).put("competence","2026-12-30").put("due","2026-12-31").put("note","")
        AccessContract.execute("finance.entry.save",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/save_entry",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(12345L,body!!.getLong("p_amount_cents"));assertEquals(0L,body.getLong("p_revision"));assertTrue(body.isNull("p_source"));subject
        }
        p.put("cents","0")
        reject{AccessContract.execute("finance.entry.save",p,subject){_,_,_->error("unexpected transport")}}
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/save_entry","GET"))
    }

    @Test fun settlementUsesFixedRpcAndExactCents(){
        val p=JSONObject().put("workspace",workspace).put("entry",subject).put("id",account).put("revision","1")
            .put("action","settle").put("principal","5000").put("interest","10").put("discount","5")
            .put("date","2026-12-30").put("reversal","").put("reason","")
        AccessContract.execute("finance.entry.event",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/apply_entry_event",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(5000L,body!!.getLong("p_principal"));assertEquals(10L,body.getLong("p_interest"));assertTrue(body.isNull("p_reversal"));account
        }
        p.put("principal","0")
        reject{AccessContract.execute("finance.entry.event",p,subject){_,_,_->error("unexpected transport")}}
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/apply_entry_event","GET"))
        AccessContract.execute("access.list",read("account_balances"),subject){path,_,_->
            assertEquals("/rest/v1/rpc/account_balances",path)
            JSONArray().put(JSONObject().put("account_id",account).put("balance_cents","90071992547409910"))
        }.also{assertEquals("90071992547409910",it.getJSONArray("rows").getJSONObject(0).getString("balance_cents"))}
    }

    @Test fun commentAndLedgerUseClosedRpc(){
        val p=JSONObject().put("workspace",workspace).put("entry",subject).put("id",account).put("body","Comment")
        AccessContract.execute("finance.entry.comment",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/add_entry_comment",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals("Comment",body!!.getString("p_body"));account
        }
        p.put("body"," ")
        reject{AccessContract.execute("finance.entry.comment",p,subject){_,_,_->error("unexpected transport")}}
        AccessContract.execute("access.list",read("account_statement",account),subject){path,method,body->
            assertEquals("/rest/v1/rpc/account_statement",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(account,body!!.getString("p_account"));JSONArray()
        }
        AccessContract.execute("access.list",read("month_summary","2026-12"),subject){path,_,body->
            assertEquals("/rest/v1/rpc/month_summary",path);assertEquals("2026-12-01",body!!.getString("p_month"));JSONArray()
        }
        reject{AccessContract.execute("access.list",read("month_summary","2026-13"),subject){_,_,_->error("unexpected transport")}}
    }
    @Test fun recurringCreateAndGenerateUseClosedEndpoints(){
        val p=JSONObject().put("workspace",workspace).put("id",subject).put("kind","income").put("name","Mensalidade")
            .put("cents","12345").put("source","").put("destination",account).put("category",subject)
            .put("anchor","2026-01-31").put("dueOffset","2").put("unit","month").put("step","1")
            .put("endDate","").put("endCount","4").put("note","")
        AccessContract.execute("finance.series.create",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/create_recurring",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(12345L,body!!.getLong("p_amount_cents"));assertEquals(4,body.getInt("p_end_count"))
            assertEquals(2,body.getInt("p_due_offset"));assertTrue(body.isNull("p_end_date"));subject
        }
        p.put("step","0")
        reject{AccessContract.execute("finance.series.create",p,subject){_,_,_->error("unexpected transport")}}
        val gen=JSONObject().put("workspace",workspace).put("id",subject).put("through","")
        val result=AccessContract.execute("finance.series.generate",gen,subject){path,method,body->
            assertEquals("/rest/v1/rpc/generate_recurring",path);assertTrue(AccessContract.allowedPath(path,method))
            assertTrue(body!!.isNull("p_through"));3
        }
        assertEquals(3,result.getInt("generated"))
        AccessContract.execute("access.list",read("recurring"),subject){path,method,body->
            assertEquals("/rest/v1/rpc/list_recurring",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(0,body!!.getInt("p_offset"));JSONArray()
        }
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/generate_recurring","GET"))
    }
    @Test fun installmentAndSeriesChangeUseClosedEndpoints(){
        val p=JSONObject().put("workspace",workspace).put("id",subject).put("kind","expense").put("name","Compra")
            .put("cents","1000").put("source",account).put("destination","").put("category",subject)
            .put("anchor","2026-12-30").put("dueOffset","0").put("unit","month").put("step","1").put("endCount","3").put("note","")
        AccessContract.execute("finance.installment.create",p,subject){path,method,body->
            assertEquals("/rest/v1/rpc/create_installment",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals(1000L,body!!.getLong("p_total"));assertEquals(3,body.getInt("p_count"));assertFalse(body.has("p_end_date"));subject
        }
        val edit=JSONObject().put("workspace",workspace).put("series",subject).put("id",account).put("revision","2").put("action","pause")
            .put("from","").put("name","").put("cents","").put("dueOffset","")
        AccessContract.execute("finance.series.change",edit,subject){path,method,body->
            assertEquals("/rest/v1/rpc/change_series",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals("pause",body!!.getString("p_action"));assertTrue(body.isNull("p_amount"));account
        }
        edit.put("cents","100")
        reject{AccessContract.execute("finance.series.change",edit,subject){_,_,_->error("unexpected transport")}}
    }
    @Test fun calendarOnlyUsesFixedMonthlyRpc(){
        AccessContract.execute("access.list",read("calendar_events","2026-12"),subject){path,method,body->
            assertEquals("/rest/v1/rpc/calendar_events",path)
            assertTrue(AccessContract.allowedPath(path,method))
            assertEquals("2026-12-01",body!!.getString("p_month"))
            assertEquals(0,body.getInt("p_offset"));JSONArray()
        }
        reject{AccessContract.execute("access.list",read("calendar_events","2026-13"),subject){_,_,_->error("unexpected transport")}}
        assertFalse(AccessContract.allowedPath("/rest/v1/rpc/calendar_events","GET"))
    }
    @Test fun reportOnlyUsesFixedBoundedRpc(){
        AccessContract.execute("access.list",read("report_rows","2026-01-01|2026-12-31"),subject){path,method,body->
            assertEquals("/rest/v1/rpc/report_rows",path);assertTrue(AccessContract.allowedPath(path,method))
            assertEquals("2026-01-01",body!!.getString("p_from"))
            assertEquals("2026-12-31",body.getString("p_to"));JSONArray()
        }
        reject{AccessContract.execute("access.list",read("report_rows","2026-01-01|2028-12-31"),subject){_,_,_->error("unexpected transport")}}
    }
}
