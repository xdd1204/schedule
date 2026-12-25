package com.xianming.schedule;

import android.Manifest;
import android.app.Activity;
import android.content.ContentUris;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.LinkedHashSet;
import java.util.Locale;

/** Read-only, user-authorized access to the phone's visible calendar occurrences. */
public class CalendarBridge {
    private final Activity activity;
    private final WebView web;
    CalendarBridge(Activity activity, WebView web) { this.activity=activity; this.web=web; }

    @JavascriptInterface public void requestAccess() {
        activity.runOnUiThread(() -> {
            if (activity.checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED)
                activity.requestPermissions(new String[]{Manifest.permission.READ_CALENDAR},73);
            else web.evaluateJavascript("window.refreshPhoneCalendar && window.refreshPhoneCalendar()",null);
        });
    }

    @JavascriptInterface public void openCalendar(double timestamp) {
        activity.runOnUiThread(() -> {
            try {
                Uri uri=ContentUris.withAppendedId(CalendarContract.CONTENT_URI.buildUpon().appendPath("time").build(),(long)timestamp);
                activity.startActivity(new Intent(Intent.ACTION_VIEW,uri));
            } catch (Exception e) { web.evaluateJavascript("toast('无法自动打开日历，请手动打开手机日历')",null); }
        });
    }

    @JavascriptInterface public void readDay(double timestamp, int requestId) {
        if (!Double.isFinite(timestamp)) return;
        // The Javascript bridge runs outside the UI thread; calendar expansion may block.
        if (activity.checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
            deliver(requestId,"permission",new JSONArray());return;
        }
        Calendar start=Calendar.getInstance();start.setTimeInMillis((long)timestamp);
        start.set(Calendar.HOUR_OF_DAY,0);start.set(Calendar.MINUTE,0);start.set(Calendar.SECOND,0);start.set(Calendar.MILLISECOND,0);
        Calendar end=(Calendar)start.clone();end.add(Calendar.DAY_OF_MONTH,1);
        // All-day events use UTC calendar dates, not a local midnight shifted to UTC.
        Calendar utc=Calendar.getInstance(TimeZone.getTimeZone("UTC"));utc.clear();
        utc.set(start.get(Calendar.YEAR),start.get(Calendar.MONTH),start.get(Calendar.DAY_OF_MONTH));
        long dayStart=utc.getTimeInMillis(), dayEnd=dayStart+86400000L;
        LinkedHashSet<String> titles=new LinkedHashSet<>();
        try (Cursor cursor=CalendarContract.Instances.query(activity.getContentResolver(),new String[]{
            CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END, CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.CALENDAR_DISPLAY_NAME, CalendarContract.Instances.STATUS
        },start.getTimeInMillis()-86400000L,end.getTimeInMillis()+86400000L)) {
            if(cursor==null) {deliver(requestId,"unavailable",new JSONArray());return;}
            while(cursor.moveToNext()) {
                if(cursor.getInt(3)!=1 || cursor.getInt(5)==CalendarContract.Events.STATUS_CANCELED)continue;
                if(cursor.getLong(1)>=dayEnd || cursor.getLong(2)<=dayStart)continue;
                String title=cursor.getString(0), source=cursor.getString(4);
                if(title==null)continue;
                String lower=title.toLowerCase(Locale.ROOT);
                String calendar=source==null?"":source.toLowerCase(Locale.ROOT);
                boolean holiday=title.matches(".*(元旦|春节|清明|劳动节|端午|中秋|国庆|除夕|调休|补班|补课|放假|休假|节假日).*")
                    || lower.contains("holiday") || calendar.contains("holiday") || calendar.contains("节假日");
                if(holiday)titles.add(title.substring(0,Math.min(title.length(),100)));
                if(titles.size()>=12)break;
            }
            deliver(requestId,"ok",new JSONArray(titles));
        } catch(SecurityException e) {deliver(requestId,"permission",new JSONArray());}
          catch(Exception e) {deliver(requestId,"unavailable",new JSONArray());}
    }

    private void deliver(int id,String status,JSONArray titles) {
        activity.runOnUiThread(() -> {
            if(!activity.isFinishing()&&!activity.isDestroyed())
                web.evaluateJavascript("window.onCalendarDay && window.onCalendarDay("+id+","+JSONObject.quote(status)+","+titles.toString()+")",null);
        });
    }
}
