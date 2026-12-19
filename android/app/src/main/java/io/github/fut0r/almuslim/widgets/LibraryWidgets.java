package io.github.fut0r.almuslim.widgets;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.res.Configuration;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import io.github.fut0r.almuslim.R;
import java.util.Locale;

/** These providers share the same local calendar, lifecycle and layout. */
public final class LibraryWidgets {
    public static final class Hijri extends NextPrayerWidget {}
    public static final class Portion extends NextPrayerWidget {}
    public static final class Khatma extends NextPrayerWidget {}
    public static final class Quran extends NextPrayerWidget {}
    public static final class Morning extends NextPrayerWidget {}
    public static final class Evening extends NextPrayerWidget {}

    private final Class<?> provider;
    private final int label;
    private final String route;
    private final String field;

    private LibraryWidgets(Class<?> provider, int label, String route, String field) {
        this.provider = provider;
        this.label = label;
        this.route = route;
        this.field = field;
    }

    private static final LibraryWidgets[] TYPES = {
        new LibraryWidgets(Hijri.class, R.string.widget_hijri_title, "/calendar", "hijri"),
        new LibraryWidgets(Portion.class, R.string.widget_portion_title, "/khatma", "portion"),
        new LibraryWidgets(Khatma.class, R.string.widget_khatma_title, "/khatma", "progress"),
        new LibraryWidgets(Quran.class, R.string.widget_quran_title, "/quran", null),
        new LibraryWidgets(Morning.class, R.string.widget_morning_title, "/adhkar/morning", null),
        new LibraryWidgets(Evening.class, R.string.widget_evening_title, "/adhkar/evening", null)
    };

    /** Only calendar-dependent widgets need the shared midnight refresh. */
    static boolean render(Context context, AppWidgetManager manager, WidgetData data, long now) {
        Context labels = context;
        if (data != null) {
            Configuration config = new Configuration(context.getResources().getConfiguration());
            config.setLocale(data.rtl ? new Locale("ar") : Locale.ENGLISH);
            labels = context.createConfigurationContext(config);
        }
        boolean needsRefresh = false;
        for (LibraryWidgets widget : TYPES) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, widget.provider));
            if (ids.length == 0) continue;
            if (widget.field != null) needsRefresh = true;
            Context strings = labels;
            WidgetRenderer.updateSizes(manager, ids, 110, new int[] {48, 96},
                h -> widget.views(context, strings, data, now, h));
        }
        return needsRefresh;
    }

    private RemoteViews views(Context context, Context labels, WidgetData data, long now, int height) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_library);
        views.setOnClickPendingIntent(android.R.id.background, WidgetRenderer.launchApp(context, route));
        if (data != null) WidgetRenderer.applyDirection(views, data);
        WidgetTheme theme = new WidgetTheme(context, views, data);
        boolean compact = height < 96;
        views.setTextColor(R.id.widget_label, theme.accent);
        views.setTextViewText(R.id.widget_label, labels.getString(label));
        views.setTextViewTextSize(R.id.widget_label, TypedValue.COMPLEX_UNIT_SP, field == null ? 15 : 12);
        views.setInt(R.id.widget_label, "setMaxLines", compact && field != null ? 1 : 2);
        if (field == null) {
            views.setViewVisibility(R.id.widget_value, View.GONE);
        } else {
            String value = data == null ? null : data.calendarValue(now, field);
            if (value == null) {
                boolean expired = data == null || data.calendarValue(now, "hijri") == null;
                value = labels.getString(expired ? R.string.widget_refresh : R.string.widget_open_plan);
            }
            views.setViewVisibility(R.id.widget_value, View.VISIBLE);
            views.setTextViewText(R.id.widget_value, value);
            views.setTextColor(R.id.widget_value, theme.ink);
            views.setTextViewTextSize(R.id.widget_value, TypedValue.COMPLEX_UNIT_SP, compact ? 13 : 16);
            views.setInt(R.id.widget_value, "setMaxLines", compact ? 1 : 2);
        }
        return views;
    }
}
