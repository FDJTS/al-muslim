package io.github.fut0r.almuslim.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Build;
import android.os.SystemClock;
import android.util.SizeF;
import android.util.TypedValue;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;
import io.github.fut0r.almuslim.MainActivity;
import io.github.fut0r.almuslim.R;
import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Draws both home screen widgets from the stored schedule and arranges for
 * them to be redrawn when the next prayer begins or the day changes.
 */
public final class WidgetRenderer {

    static final String ACTION_REFRESH = "io.github.fut0r.almuslim.widgets.REFRESH";

    private static final int[] ROW_IDS = {
        R.id.widget_row_0, R.id.widget_row_1, R.id.widget_row_2, R.id.widget_row_3, R.id.widget_row_4, R.id.widget_row_5
    };
    private static final int[] NAME_IDS = {
        R.id.widget_name_0, R.id.widget_name_1, R.id.widget_name_2, R.id.widget_name_3, R.id.widget_name_4, R.id.widget_name_5
    };
    private static final int[] TIME_IDS = {
        R.id.widget_time_0, R.id.widget_time_1, R.id.widget_time_2, R.id.widget_time_3, R.id.widget_time_4, R.id.widget_time_5
    };

    private WidgetRenderer() {}

    public static synchronized void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;

        long now = System.currentTimeMillis();
        String json = WidgetStore.load(context);
        WidgetData data = json == null ? null : WidgetData.parse(json);

        int[] nextIds = manager.getAppWidgetIds(new ComponentName(context, NextPrayerWidget.class));
        updateSizes(manager, nextIds, 110, new int[] {48, 105, 120, 145},
            h -> nextPrayerViews(context, data, now, h));

        int[] timesIds = manager.getAppWidgetIds(new ComponentName(context, PrayerTimesWidget.class));
        updateSizes(manager, timesIds, 195, new int[] {110, 145, 170, 200},
            h -> prayerTimesViews(context, data, now, h));

        boolean calendar = LibraryWidgets.render(context, manager, data, now);
        boolean prayers = nextIds.length + timesIds.length > 0;
        scheduleRefresh(context, prayers || calendar ? data : null, now, prayers);
    }

    interface Layout {
        RemoteViews atHeight(int height);
    }

    /** Let Android 12+ choose the closest layout on rotation and resize. */
    static void updateSizes(AppWidgetManager manager, int[] ids, int minWidth, int[] heights, Layout layout) {
        if (ids.length == 0) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Map<SizeF, RemoteViews> variants = new LinkedHashMap<>();
            for (int height : heights) variants.put(new SizeF(minWidth, height), layout.atHeight(height));
            manager.updateAppWidget(ids, new RemoteViews(variants));
        } else {
            for (int id : ids) {
                int height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, heights[0]);
                manager.updateAppWidget(id, layout.atHeight(height));
            }
        }
    }

    static RemoteViews nextPrayerViews(Context context, WidgetData data, long now, int height) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_next_prayer);
        views.setOnClickPendingIntent(android.R.id.background, launchApp(context, "/prayers"));
        WidgetTheme theme = new WidgetTheme(context, views, data);
        views.setTextColor(R.id.widget_message, theme.secondary);

        WidgetData.Prayer next = data == null ? null : data.nextPrayer(now);
        if (data == null || data.message != null || next == null) {
            showMessage(context, views, data);
            return views;
        }

        applyDirection(views, data);
        views.setViewVisibility(R.id.widget_content, View.VISIBLE);
        views.setViewVisibility(R.id.widget_message, View.GONE);
        String label = data.nextLabel(next, now);
        if (label != null) views.setTextViewText(R.id.widget_label, label);
        views.setTextColor(R.id.widget_label, theme.secondary);
        views.setTextColor(R.id.widget_prayer_name, theme.accent);
        views.setTextColor(R.id.widget_countdown, theme.ink);
        views.setTextColor(R.id.widget_prayer_time, theme.ink);
        views.setTextColor(R.id.widget_location, theme.secondary);
        views.setTextColor(R.id.widget_hijri, theme.secondary);
        views.setTextViewText(R.id.widget_prayer_name, next.name);
        views.setTextViewText(R.id.widget_prayer_time, next.time);
        views.setTextViewText(R.id.widget_location, data.location == null ? "" : data.location);
        WidgetData.Day today = data.today(now);
        views.setTextViewText(R.id.widget_hijri, today == null || today.hijri == null ? "" : today.hijri);
        boolean compact = height < 105;
        views.setViewVisibility(R.id.widget_label, height < 120 ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_details, compact ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_hijri, height < 145 ? View.GONE : View.VISIBLE);
        views.setTextViewTextSize(R.id.widget_prayer_name, TypedValue.COMPLEX_UNIT_SP, compact ? 13 : 18);
        views.setTextViewTextSize(R.id.widget_countdown, TypedValue.COMPLEX_UNIT_SP, compact ? 16 : 22);
        if (label != null) views.setContentDescription(R.id.widget_prayer_name, label + " · " + next.name + " · " + next.time);

        // The system keeps this countdown ticking; the widget itself is not redrawn every second.
        showCountdown(views, R.id.widget_countdown, next.at, now);
        return views;
    }

    static RemoteViews prayerTimesViews(Context context, WidgetData data, long now, int height) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer_times);
        views.setOnClickPendingIntent(android.R.id.background, launchApp(context, "/prayers"));
        WidgetTheme theme = new WidgetTheme(context, views, data);
        views.setTextColor(R.id.widget_message, theme.secondary);

        WidgetData.Day today = data == null ? null : data.today(now);
        if (data == null || data.message != null || today == null) {
            showMessage(context, views, data);
            return views;
        }

        applyDirection(views, data);
        views.setViewVisibility(R.id.widget_content, View.VISIBLE);
        views.setViewVisibility(R.id.widget_message, View.GONE);
        if (data.labelToday != null) views.setTextViewText(R.id.widget_label, data.labelToday);
        views.setTextColor(R.id.widget_label, theme.secondary);
        views.setTextColor(R.id.widget_date, theme.secondary);
        views.setTextColor(R.id.widget_location, theme.secondary);
        views.setTextColor(R.id.widget_next_name, theme.accent);
        views.setTextColor(R.id.widget_countdown, theme.accent);
        views.setTextViewText(R.id.widget_date, today.hijri == null ? "" : today.hijri);
        views.setViewVisibility(R.id.widget_first_header, height < 200 ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_second_header, height < 170 ? View.GONE : View.VISIBLE);
        views.setTextViewText(R.id.widget_location, data.location == null ? "" : data.location);

        WidgetData.Prayer next = data.nextPrayer(now);
        if (next == null) {
            views.setChronometer(R.id.widget_countdown, 0, null, false);
            views.setViewVisibility(R.id.widget_next_name, View.GONE);
            views.setViewVisibility(R.id.widget_countdown, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_next_name, View.VISIBLE);
            views.setViewVisibility(R.id.widget_countdown, View.VISIBLE);
            boolean tomorrow = !data.dateKey(now).equals(data.dateKey(next.at));
            views.setTextViewText(R.id.widget_next_name, tomorrow && data.labelTomorrow != null
                ? next.name + " · " + data.labelTomorrow : next.name);
            if (height >= 170) showCountdown(views, R.id.widget_countdown, next.at, now);
            else views.setChronometer(R.id.widget_countdown, 0, null, false);
        }

        for (int i = 0; i < ROW_IDS.length; i++) {
            if (i >= today.prayers.size()) {
                views.setViewVisibility(ROW_IDS[i], View.GONE);
                continue;
            }
            WidgetData.Prayer prayer = today.prayers.get(i);
            boolean isNext = next != null && next.at == prayer.at;
            boolean muted = "sunrise".equals(prayer.id) || prayer.at <= now;
            int color = isNext ? theme.accent : muted ? theme.secondary : theme.ink;

            views.setViewVisibility(ROW_IDS[i], View.VISIBLE);
            // A launcher can reuse its layout. Reset the previous highlight explicitly.
            views.setInt(ROW_IDS[i], "setBackgroundColor", isNext ? theme.wash : android.graphics.Color.TRANSPARENT);
            int size = height < 145 ? 11 : 14;
            views.setTextViewTextSize(NAME_IDS[i], TypedValue.COMPLEX_UNIT_SP, size);
            views.setTextViewTextSize(TIME_IDS[i], TypedValue.COMPLEX_UNIT_SP, size);
            views.setTextViewText(NAME_IDS[i], isNext ? bold(prayer.name) : prayer.name);
            views.setTextViewText(TIME_IDS[i], isNext ? bold(prayer.time) : prayer.time);
            views.setTextColor(NAME_IDS[i], color);
            views.setTextColor(TIME_IDS[i], color);
        }
        return views;
    }

    private static void showCountdown(RemoteViews views, int viewId, long at, long now) {
        long base = SystemClock.elapsedRealtime() + (at - now);
        views.setChronometerCountDown(viewId, true);
        views.setChronometer(viewId, base, null, true);
    }

    private static void showMessage(Context context, RemoteViews views, WidgetData data) {
        views.setChronometer(R.id.widget_countdown, 0, null, false);
        String message = context.getString(R.string.widget_open_app);
        if (data != null) {
            applyDirection(views, data);
            if (data.message != null) message = data.message;
            else if (data.labelOpen != null) message = data.labelOpen;
        }
        views.setViewVisibility(R.id.widget_content, View.GONE);
        views.setViewVisibility(R.id.widget_message, View.VISIBLE);
        views.setTextViewText(R.id.widget_message, message);
    }

    /** The app's language can differ from the system's, so the direction comes from the app. */
    static void applyDirection(RemoteViews views, WidgetData data) {
        views.setInt(
            android.R.id.background,
            "setLayoutDirection",
            data.rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR
        );
    }

    private static CharSequence bold(String text) {
        SpannableString styled = new SpannableString(text == null ? "" : text);
        styled.setSpan(new StyleSpan(Typeface.BOLD), 0, styled.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return styled;
    }

    static PendingIntent launchApp(Context context, String path) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(PrayerWidgetsPlugin.SECTION)
            .putExtra("path", path)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            path.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent refreshBroadcast(Context context) {
        Intent intent = new Intent(context, NextPrayerWidget.class).setAction(ACTION_REFRESH);
        return PendingIntent.getBroadcast(
            context,
            1,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    /**
     * Wakes the widgets at the next moment their content changes: when the next
     * prayer begins, or at midnight. Passing null data cancels the alarm.
     */
    private static void scheduleRefresh(Context context, WidgetData data, long now, boolean prayers) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;

        PendingIntent refresh = refreshBroadcast(context);
        alarms.cancel(refresh);
        if (data == null || (data.today(now) == null && data.calendarValue(now, "hijri") == null)) return;

        Calendar midnight = Calendar.getInstance(data.zone());
        midnight.setTimeInMillis(now);
        midnight.add(Calendar.DAY_OF_YEAR, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);

        long trigger = midnight.getTimeInMillis();
        WidgetData.Prayer next = prayers ? data.nextPrayer(now) : null;
        if (next != null && next.at < trigger) trigger = next.at;
        trigger += 1000;

        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC, trigger, refresh);
            } else {
                // Exact alarms are not allowed: a short delay is acceptable, and the
                // periodic system update is a second safety net.
                alarms.setAndAllowWhileIdle(AlarmManager.RTC, trigger, refresh);
            }
        } catch (SecurityException error) {
            alarms.set(AlarmManager.RTC, trigger, refresh);
        }
    }
}
