package io.github.fut0r.almuslim.widgets;

import android.content.Context;
import android.content.res.Configuration;
import android.widget.RemoteViews;
import io.github.fut0r.almuslim.R;

/** Resolve the saved app preference, including an explicit override of launcher night mode. */
final class WidgetTheme {
    final int ink;
    final int secondary;
    final int accent;
    final int wash;

    WidgetTheme(Context context, RemoteViews views, WidgetData data) {
        String mode = data == null ? "system" : data.theme;
        boolean systemDark = (context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        boolean amoled = "amoled".equals(mode);
        boolean dark = amoled || "dark".equals(mode) || ("system".equals(mode) && systemDark);
        boolean warm = "parchment".equals(mode);
        boolean clay = data != null && data.clay;
        int background = amoled ? R.drawable.widget_background_amoled : dark ? R.drawable.widget_background_dark
            : warm ? R.drawable.widget_background_parchment : R.drawable.widget_background_light;
        views.setInt(android.R.id.background, "setBackgroundResource", background);
        ink = context.getColor(dark ? R.color.widget_dark_ink : warm ? R.color.widget_parchment_ink : R.color.widget_light_ink);
        secondary = context.getColor(dark ? R.color.widget_dark_sub : clay ? R.color.widget_clay_sub
            : warm ? R.color.widget_parchment_sub : R.color.widget_light_sub);
        if (clay) {
            accent = context.getColor(dark ? R.color.widget_clay_dark_primary : R.color.widget_clay_primary);
            wash = context.getColor(dark ? R.color.widget_clay_dark_wash : R.color.widget_clay_wash);
        } else {
            accent = context.getColor(dark ? R.color.widget_dark_primary : warm ? R.color.widget_parchment_primary : R.color.widget_light_primary);
            wash = context.getColor(amoled ? R.color.widget_amoled_wash : dark ? R.color.widget_dark_wash
                : warm ? R.color.widget_parchment_wash : R.color.widget_light_wash);
        }
    }
}
