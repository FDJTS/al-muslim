package io.github.fut0r.almuslim.widgets;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The schedule the widgets display. It is produced by the web app (see
 * src/services/widgets.ts), which calculates the prayer times and formats every
 * label in the user's language, so nothing is calculated or translated here.
 */
final class WidgetData {
    private static final String[] PRAYER_IDS = {"fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"};

    static final class Prayer {
        String id;
        String name;
        String time;
        long at;
    }

    static final class Day {
        String date;
        String hijri;
        final List<Prayer> prayers = new ArrayList<>();
    }

    boolean rtl;
    String theme;
    boolean clay;
    String timeZone;
    String location;
    String message;
    String labelNextPrayer;
    String labelToday;
    String labelTomorrow;
    String labelOpen;
    String labelRemaining;
    JSONObject calendar;
    final List<Day> days = new ArrayList<>();

    private WidgetData() {}

    /** Returns null when the stored data cannot be read. */
    static WidgetData parse(String json) {
        if (json == null || json.length() > 256 * 1024) return null;
        try {
            JSONObject root = new JSONObject(json);
            if (root.optInt("version", 0) != 1) return null;
            WidgetData data = new WidgetData();
            data.rtl = root.optBoolean("rtl", false);
            data.theme = switch (root.optString("theme", "system")) {
                case "light", "dark", "parchment", "amoled" -> root.optString("theme");
                default -> "system";
            };
            data.clay = "clay".equals(root.optString("palette"));
            data.timeZone = text(root, "timeZone");
            data.location = text(root, "location");
            data.message = text(root, "message");
            data.calendar = root.optJSONObject("calendar");

            JSONObject labels = root.optJSONObject("labels");
            if (labels != null) {
                data.labelNextPrayer = text(labels, "nextPrayer");
                data.labelToday = text(labels, "today");
                data.labelTomorrow = text(labels, "tomorrow");
                data.labelOpen = text(labels, "open");
                data.labelRemaining = text(labels, "remaining");
            }

            JSONArray days = root.optJSONArray("days");
            if (days == null || days.length() > 31) return null;
            for (int i = 0; days != null && i < days.length(); i++) {
                JSONObject source = days.getJSONObject(i);
                Day day = new Day();
                day.date = text(source, "date");
                day.hijri = text(source, "hijri");
                JSONArray prayers = source.optJSONArray("prayers");
                if (day.date == null || !day.date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") ||
                    prayers == null || prayers.length() != PRAYER_IDS.length) return null;
                for (int j = 0; prayers != null && j < prayers.length(); j++) {
                    JSONObject item = prayers.getJSONObject(j);
                    Prayer prayer = new Prayer();
                    prayer.id = text(item, "id");
                    prayer.name = text(item, "name");
                    prayer.time = text(item, "time");
                    prayer.at = item.getLong("at");
                    if (prayer.at <= 0 || prayer.name == null || prayer.time == null || !PRAYER_IDS[j].equals(prayer.id)) return null;
                    day.prayers.add(prayer);
                }
                data.days.add(day);
            }
            return data;
        } catch (JSONException error) {
            return null;
        }
    }

    private static String text(JSONObject object, String key) {
        return object.isNull(key) ? null : object.optString(key, null);
    }

    TimeZone zone() {
        return timeZone == null ? TimeZone.getDefault() : TimeZone.getTimeZone(timeZone);
    }

    String dateKey(long now) {
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        format.setTimeZone(zone());
        return format.format(new Date(now));
    }

    String calendarValue(long now, String key) {
        JSONObject item = calendar == null ? null : calendar.optJSONObject(dateKey(now));
        return item == null ? null : text(item, key);
    }

    /** The civil day at the chosen city. */
    Day today(long now) {
        String key = dateKey(now);
        for (Day day : days) {
            if (key.equals(day.date)) return day;
        }
        return null;
    }

    /** The next obligatory prayer after `now` (sunrise is only a time marker), or null. */
    Prayer nextPrayer(long now) {
        if (today(now) == null) return null;
        // Match the app's three-day search window, including offsets crossing midnight.
        // An unavailable day must not produce a countdown to a prayer several days away.
        Calendar limit = Calendar.getInstance(zone());
        limit.setTimeInMillis(now);
        limit.add(Calendar.DAY_OF_YEAR, 2);
        limit.set(Calendar.HOUR_OF_DAY, 0);
        limit.set(Calendar.MINUTE, 0);
        limit.set(Calendar.SECOND, 0);
        limit.set(Calendar.MILLISECOND, 0);
        long end = limit.getTimeInMillis();
        Prayer next = null;
        for (Day day : days) {
            for (Prayer prayer : day.prayers) {
                if (prayer.at > now && prayer.at < end && !"sunrise".equals(prayer.id) && (next == null || prayer.at < next.at)) {
                    next = prayer;
                }
            }
        }
        return next;
    }

    String nextLabel(Prayer next, long now) {
        return labelTomorrow != null && !dateKey(now).equals(dateKey(next.at)) ? labelTomorrow : labelNextPrayer;
    }
}
