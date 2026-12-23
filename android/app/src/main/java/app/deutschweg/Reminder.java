package app.deutschweg;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;

/** One friendly notification a day, at the time chosen in the settings. */
public class Reminder extends BroadcastReceiver {
    private static final String CH = "daily";

    static void set(Context c, String time) {
        c.getSharedPreferences("reminder", 0).edit().putString("time", time).apply();
        schedule(c, time);
    }

    private static void schedule(Context c, String time) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction("app.deutschweg.REMIND"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (!time.matches("\\d\\d:\\d\\d")) return;
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2)));
        t.set(Calendar.MINUTE, Integer.parseInt(time.substring(3)));
        t.set(Calendar.SECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 60_000) t.add(Calendar.DAY_OF_YEAR, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        String time = c.getSharedPreferences("reminder", 0).getString("time", "");
        if ("app.deutschweg.REMIND".equals(i.getAction())) show(c);
        schedule(c, time);
    }

    private static void show(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CH, "Daily reminder", NotificationManager.IMPORTANCE_DEFAULT));
            b = new Notification.Builder(c, CH);
        } else b = new Notification.Builder(c);
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        nm.notify(1, b.setSmallIcon(R.drawable.ic_note).setColor(0xFFFFCB05).setContentTitle("Zeit für Deutsch!").setContentText("Your plan for today is ready.").setContentIntent(open).setAutoCancel(true).build());
    }
}
