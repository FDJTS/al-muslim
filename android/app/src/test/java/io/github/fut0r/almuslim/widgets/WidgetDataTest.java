package io.github.fut0r.almuslim.widgets;

import static org.junit.Assert.*;

import java.time.Instant;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

public class WidgetDataTest {
    private static final long START = Instant.parse("2026-03-08T05:00:00Z").toEpochMilli();

    // Synthetic instants exercise the payload contract, not religious accuracy.
    private JSONObject schedule() throws JSONException {
        JSONArray days = new JSONArray();
        for (int index = 0; index < 2; index++) {
            String[] ids = {"fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"};
            int[] hours = {4, 6, 11, 14, 17, 19};
            JSONArray prayers = new JSONArray();
            for (int j = 0; j < ids.length; j++) {
                prayers.put(new JSONObject().put("id", ids[j]).put("name", ids[j]).put("time", ids[j])
                    .put("at", START + (hours[j] + index * 23) * 3600000L));
            }
            days.put(new JSONObject().put("date", index == 0 ? "2026-03-08" : "2026-03-09").put("prayers", prayers));
        }
        return new JSONObject().put("version", 1).put("rtl", true).put("timeZone", "America/New_York").put("days", days);
    }

    @Test public void selectedCityMidnightAccountsForDst() throws JSONException {
        WidgetData data = WidgetData.parse(schedule().toString());
        assertNotNull(data);
        assertTrue(data.rtl);
        assertNull(data.today(START - 1));
        long midnight = START + 23 * 3600000L;
        assertEquals("2026-03-08", data.today(midnight - 1).date);
        assertEquals("2026-03-09", data.today(midnight).date);
        assertEquals("fajr", data.nextPrayer(midnight - 1).id);
    }

    @Test public void aMarkerOrElapsedTimeIsNeverTheNextPrayer() throws JSONException {
        WidgetData data = WidgetData.parse(schedule().toString());
        assertEquals("fajr", data.nextPrayer(START).id);
        assertEquals("dhuhr", data.nextPrayer(START + 4 * 3600000L).id);
        assertNull(data.nextPrayer(START + 48 * 3600000L));
    }

    @Test public void labelSwitchesAtCityMidnightAndAnExpiredDayDoesNotSkipAhead() throws JSONException {
        WidgetData data = WidgetData.parse(schedule().put("labels", new JSONObject()
            .put("nextPrayer", "Next prayer").put("tomorrow", "Tomorrow")).toString());
        long midnight = START + 23 * 3600000L;
        assertEquals("Tomorrow", data.nextLabel(data.nextPrayer(midnight - 1), midnight - 1));
        assertEquals("Next prayer", data.nextLabel(data.nextPrayer(midnight), midnight));
        data.days.get(1).date = "2026-03-10";
        for (WidgetData.Prayer p : data.days.get(1).prayers) p.at += 24 * 3600000L;
        assertNull(data.nextPrayer(midnight - 1));
    }

    @Test public void themeDefaultsForExistingProfilesAndRespectsNewPreferences() throws JSONException {
        assertEquals("system", WidgetData.parse(schedule().toString()).theme);
        assertEquals("system", WidgetData.parse(schedule().put("theme", "unsupported").toString()).theme);
        for (String theme : new String[] {"light", "dark", "parchment", "amoled"}) {
            WidgetData data = WidgetData.parse(schedule().put("theme", theme).put("palette", "clay").toString());
            assertEquals(theme, data.theme);
            assertTrue(data.clay);
        }
    }

    @Test public void changesFromOffsetsUseTheEarliestInstant() throws JSONException {
        JSONObject source = schedule();
        source.getJSONArray("days").getJSONObject(0).getJSONArray("prayers")
            .getJSONObject(3).put("at", START + 10 * 3600000L);
        assertEquals("asr", WidgetData.parse(source.toString()).nextPrayer(START + 7 * 3600000L).id);
    }

    @Test public void dailyPortionDoesNotRequireLocationOrLeakAcrossDays() throws JSONException {
        JSONObject source = schedule().put("days", new JSONArray()).put("calendar",
            new JSONObject().put("2026-03-08", new JSONObject().put("portion", "12 ayahs")));
        WidgetData data = WidgetData.parse(source.toString());
        assertEquals("12 ayahs", data.calendarValue(START, "portion"));
        assertNull(data.calendarValue(START + 24 * 3600000L, "portion"));
        assertNull(data.nextPrayer(START));
    }

    @Test public void invalidPayloadFailsClosed() throws JSONException {
        assertNull(WidgetData.parse(null));
        assertNull(WidgetData.parse("not JSON"));
        assertNull(WidgetData.parse("{}"));
        assertNull(WidgetData.parse(schedule().put("version", 7).toString()));
        JSONObject malformed = schedule();
        malformed.getJSONArray("days").getJSONObject(0).getJSONArray("prayers").getJSONObject(1).put("id", "fajr");
        assertNull(WidgetData.parse(malformed.toString()));
        JSONObject source = schedule();
        source.getJSONArray("days").getJSONObject(0).getJSONArray("prayers").remove(1);
        assertNull(WidgetData.parse(source.toString()));
    }
}
