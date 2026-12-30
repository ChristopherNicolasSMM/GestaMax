-- Aplicação operacional autorizada exclusivamente no GestaMax-dev (30/12/2026).
-- Fora do runner de testes e das migrations automáticas: não ativar em outro ambiente sem autorização.
create extension if not exists pg_cron;
select cron.schedule('gestamax-recurring-hourly','13 * * * *','select gestamax_private.run_recurring_worker();');
-- Verificação: select jobid,jobname,schedule,active from cron.job where jobname='gestamax-recurring-hourly';
-- Pausa operacional, se autorizada: select cron.alter_job(job_id := (select jobid from cron.job where jobname='gestamax-recurring-hourly'), active := false);
