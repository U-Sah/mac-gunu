package io.github.usah.macgunu;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** 3 saatte bir çalışan iş: favori maçlar için alarmı yeniler. */
public class GolPlanlayici extends JobService {
    @Override
    public boolean onStartJob(JobParameters parametreler) {
        new Thread(() -> {
            try { GolCekirdek.planla(getApplicationContext()); }
            finally { jobFinished(parametreler, false); }
        }, "gol-planla").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters parametreler) { return true; }
}
