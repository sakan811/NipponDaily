/**
 * The daily-word catalogue and its date logic — imported by BOTH the server
 * (GET /api/daily-word, GET /api/explore) and the content tests, so a
 * month's worth of entries is registered in exactly one place.
 *
 * Server and tests only — importing this from app/ would ship every future
 * word to the browser. The data-free labels live in shared/word-labels.ts.
 *
 * To add a month, follow "Adding and fixing words"
 * (app/pages/docs/authoring.vue), then add its import below.
 */
import { memoByDay } from "./day-memo";
import { daysBetween, jstDate } from "./jst";
import { restoredMonth, type StoredEntry } from "./stored-words";
import posReference from "~~/data/reference/pos.json";
import type {
  DailyWordPayload,
  JlptLevel,
  PartWordRef,
  WordEntry,
} from "~~/types/index";
import may2005 from "~~/data/words/2005-05.json";
import june2005 from "~~/data/words/2005-06.json";
import july2005 from "~~/data/words/2005-07.json";
import august2005 from "~~/data/words/2005-08.json";
import september2005 from "~~/data/words/2005-09.json";
import october2005 from "~~/data/words/2005-10.json";
import november2005 from "~~/data/words/2005-11.json";
import december2005 from "~~/data/words/2005-12.json";
import january2006 from "~~/data/words/2006-01.json";
import february2006 from "~~/data/words/2006-02.json";
import march2006 from "~~/data/words/2006-03.json";
import april2006 from "~~/data/words/2006-04.json";
import may2006 from "~~/data/words/2006-05.json";
import june2006 from "~~/data/words/2006-06.json";
import july2006 from "~~/data/words/2006-07.json";
import august2006 from "~~/data/words/2006-08.json";
import september2006 from "~~/data/words/2006-09.json";
import october2006 from "~~/data/words/2006-10.json";
import november2006 from "~~/data/words/2006-11.json";
import december2006 from "~~/data/words/2006-12.json";
import january2007 from "~~/data/words/2007-01.json";
import february2007 from "~~/data/words/2007-02.json";
import march2007 from "~~/data/words/2007-03.json";
import april2007 from "~~/data/words/2007-04.json";
import may2007 from "~~/data/words/2007-05.json";
import june2007 from "~~/data/words/2007-06.json";
import july2007 from "~~/data/words/2007-07.json";
import august2007 from "~~/data/words/2007-08.json";
import september2007 from "~~/data/words/2007-09.json";
import october2007 from "~~/data/words/2007-10.json";
import november2007 from "~~/data/words/2007-11.json";
import december2007 from "~~/data/words/2007-12.json";
import january2008 from "~~/data/words/2008-01.json";
import february2008 from "~~/data/words/2008-02.json";
import march2008 from "~~/data/words/2008-03.json";
import april2008 from "~~/data/words/2008-04.json";
import may2008 from "~~/data/words/2008-05.json";
import june2008 from "~~/data/words/2008-06.json";
import july2008 from "~~/data/words/2008-07.json";
import august2008 from "~~/data/words/2008-08.json";
import september2008 from "~~/data/words/2008-09.json";
import october2008 from "~~/data/words/2008-10.json";
import november2008 from "~~/data/words/2008-11.json";
import december2008 from "~~/data/words/2008-12.json";
import january2009 from "~~/data/words/2009-01.json";
import february2009 from "~~/data/words/2009-02.json";
import march2009 from "~~/data/words/2009-03.json";
import april2009 from "~~/data/words/2009-04.json";
import may2009 from "~~/data/words/2009-05.json";
import june2009 from "~~/data/words/2009-06.json";
import july2009 from "~~/data/words/2009-07.json";
import august2009 from "~~/data/words/2009-08.json";
import september2009 from "~~/data/words/2009-09.json";
import october2009 from "~~/data/words/2009-10.json";
import november2009 from "~~/data/words/2009-11.json";
import december2009 from "~~/data/words/2009-12.json";
import january2010 from "~~/data/words/2010-01.json";
import february2010 from "~~/data/words/2010-02.json";
import march2010 from "~~/data/words/2010-03.json";
import april2010 from "~~/data/words/2010-04.json";
import may2010 from "~~/data/words/2010-05.json";
import june2010 from "~~/data/words/2010-06.json";
import july2010 from "~~/data/words/2010-07.json";
import august2010 from "~~/data/words/2010-08.json";
import september2010 from "~~/data/words/2010-09.json";
import october2010 from "~~/data/words/2010-10.json";
import november2010 from "~~/data/words/2010-11.json";
import december2010 from "~~/data/words/2010-12.json";
import january2011 from "~~/data/words/2011-01.json";
import february2011 from "~~/data/words/2011-02.json";
import march2011 from "~~/data/words/2011-03.json";
import april2011 from "~~/data/words/2011-04.json";
import may2011 from "~~/data/words/2011-05.json";
import june2011 from "~~/data/words/2011-06.json";
import july2011 from "~~/data/words/2011-07.json";
import august2011 from "~~/data/words/2011-08.json";
import september2011 from "~~/data/words/2011-09.json";
import october2011 from "~~/data/words/2011-10.json";
import november2011 from "~~/data/words/2011-11.json";
import december2011 from "~~/data/words/2011-12.json";
import january2012 from "~~/data/words/2012-01.json";
import february2012 from "~~/data/words/2012-02.json";
import march2012 from "~~/data/words/2012-03.json";
import april2012 from "~~/data/words/2012-04.json";
import may2012 from "~~/data/words/2012-05.json";
import june2012 from "~~/data/words/2012-06.json";
import july2012 from "~~/data/words/2012-07.json";
import august2012 from "~~/data/words/2012-08.json";
import september2012 from "~~/data/words/2012-09.json";
import october2012 from "~~/data/words/2012-10.json";
import november2012 from "~~/data/words/2012-11.json";
import december2012 from "~~/data/words/2012-12.json";
import january2013 from "~~/data/words/2013-01.json";
import february2013 from "~~/data/words/2013-02.json";
import march2013 from "~~/data/words/2013-03.json";
import april2013 from "~~/data/words/2013-04.json";
import may2013 from "~~/data/words/2013-05.json";
import june2013 from "~~/data/words/2013-06.json";
import july2013 from "~~/data/words/2013-07.json";
import august2013 from "~~/data/words/2013-08.json";
import september2013 from "~~/data/words/2013-09.json";
import october2013 from "~~/data/words/2013-10.json";
import november2013 from "~~/data/words/2013-11.json";
import december2013 from "~~/data/words/2013-12.json";
import january2014 from "~~/data/words/2014-01.json";
import february2014 from "~~/data/words/2014-02.json";
import march2014 from "~~/data/words/2014-03.json";
import april2014 from "~~/data/words/2014-04.json";
import may2014 from "~~/data/words/2014-05.json";
import june2014 from "~~/data/words/2014-06.json";
import july2014 from "~~/data/words/2014-07.json";
import august2014 from "~~/data/words/2014-08.json";
import september2014 from "~~/data/words/2014-09.json";
import october2014 from "~~/data/words/2014-10.json";
import november2014 from "~~/data/words/2014-11.json";
import december2014 from "~~/data/words/2014-12.json";
import january2015 from "~~/data/words/2015-01.json";
import february2015 from "~~/data/words/2015-02.json";
import march2015 from "~~/data/words/2015-03.json";
import april2015 from "~~/data/words/2015-04.json";
import may2015 from "~~/data/words/2015-05.json";
import june2015 from "~~/data/words/2015-06.json";
import july2015 from "~~/data/words/2015-07.json";
import august2015 from "~~/data/words/2015-08.json";
import september2015 from "~~/data/words/2015-09.json";
import october2015 from "~~/data/words/2015-10.json";
import november2015 from "~~/data/words/2015-11.json";
import december2015 from "~~/data/words/2015-12.json";
import january2016 from "~~/data/words/2016-01.json";
import february2016 from "~~/data/words/2016-02.json";
import march2016 from "~~/data/words/2016-03.json";
import april2016 from "~~/data/words/2016-04.json";
import may2016 from "~~/data/words/2016-05.json";
import june2016 from "~~/data/words/2016-06.json";
import july2016 from "~~/data/words/2016-07.json";
import august2016 from "~~/data/words/2016-08.json";
import september2016 from "~~/data/words/2016-09.json";
import october2016 from "~~/data/words/2016-10.json";
import november2016 from "~~/data/words/2016-11.json";
import december2016 from "~~/data/words/2016-12.json";
import january2017 from "~~/data/words/2017-01.json";
import february2017 from "~~/data/words/2017-02.json";
import march2017 from "~~/data/words/2017-03.json";
import april2017 from "~~/data/words/2017-04.json";
import may2017 from "~~/data/words/2017-05.json";
import june2017 from "~~/data/words/2017-06.json";
import july2017 from "~~/data/words/2017-07.json";
import august2017 from "~~/data/words/2017-08.json";
import september2017 from "~~/data/words/2017-09.json";
import october2017 from "~~/data/words/2017-10.json";
import november2017 from "~~/data/words/2017-11.json";
import december2017 from "~~/data/words/2017-12.json";
import january2018 from "~~/data/words/2018-01.json";
import february2018 from "~~/data/words/2018-02.json";
import march2018 from "~~/data/words/2018-03.json";
import april2018 from "~~/data/words/2018-04.json";
import may2018 from "~~/data/words/2018-05.json";
import june2018 from "~~/data/words/2018-06.json";
import july2018 from "~~/data/words/2018-07.json";
import august2018 from "~~/data/words/2018-08.json";
import september2018 from "~~/data/words/2018-09.json";
import october2018 from "~~/data/words/2018-10.json";
import november2018 from "~~/data/words/2018-11.json";
import december2018 from "~~/data/words/2018-12.json";
import january2019 from "~~/data/words/2019-01.json";
import february2019 from "~~/data/words/2019-02.json";
import march2019 from "~~/data/words/2019-03.json";
import april2019 from "~~/data/words/2019-04.json";
import may2019 from "~~/data/words/2019-05.json";
import june2019 from "~~/data/words/2019-06.json";
import july2019 from "~~/data/words/2019-07.json";
import august2019 from "~~/data/words/2019-08.json";
import september2019 from "~~/data/words/2019-09.json";
import october2019 from "~~/data/words/2019-10.json";
import november2019 from "~~/data/words/2019-11.json";
import december2019 from "~~/data/words/2019-12.json";
import january2020 from "~~/data/words/2020-01.json";
import february2020 from "~~/data/words/2020-02.json";
import march2020 from "~~/data/words/2020-03.json";
import april2020 from "~~/data/words/2020-04.json";
import may2020 from "~~/data/words/2020-05.json";
import june2020 from "~~/data/words/2020-06.json";
import july2020 from "~~/data/words/2020-07.json";
import august2020 from "~~/data/words/2020-08.json";
import september2020 from "~~/data/words/2020-09.json";
import october2020 from "~~/data/words/2020-10.json";
import november2020 from "~~/data/words/2020-11.json";
import december2020 from "~~/data/words/2020-12.json";
import january2021 from "~~/data/words/2021-01.json";
import february2021 from "~~/data/words/2021-02.json";
import march2021 from "~~/data/words/2021-03.json";
import april2021 from "~~/data/words/2021-04.json";
import may2021 from "~~/data/words/2021-05.json";
import june2021 from "~~/data/words/2021-06.json";
import july2021 from "~~/data/words/2021-07.json";
import august2021 from "~~/data/words/2021-08.json";
import september2021 from "~~/data/words/2021-09.json";
import october2021 from "~~/data/words/2021-10.json";
import november2021 from "~~/data/words/2021-11.json";
import december2021 from "~~/data/words/2021-12.json";
import january2022 from "~~/data/words/2022-01.json";
import february2022 from "~~/data/words/2022-02.json";
import march2022 from "~~/data/words/2022-03.json";
import april2022 from "~~/data/words/2022-04.json";
import may2022 from "~~/data/words/2022-05.json";
import june2022 from "~~/data/words/2022-06.json";
import july2022 from "~~/data/words/2022-07.json";
import august2022 from "~~/data/words/2022-08.json";
import september2022 from "~~/data/words/2022-09.json";
import october2022 from "~~/data/words/2022-10.json";
import november2022 from "~~/data/words/2022-11.json";
import december2022 from "~~/data/words/2022-12.json";
import january2023 from "~~/data/words/2023-01.json";
import february2023 from "~~/data/words/2023-02.json";
import march2023 from "~~/data/words/2023-03.json";
import april2023 from "~~/data/words/2023-04.json";
import may2023 from "~~/data/words/2023-05.json";
import june2023 from "~~/data/words/2023-06.json";
import july2023 from "~~/data/words/2023-07.json";
import august2023 from "~~/data/words/2023-08.json";
import september2023 from "~~/data/words/2023-09.json";
import october2023 from "~~/data/words/2023-10.json";
import november2023 from "~~/data/words/2023-11.json";
import december2023 from "~~/data/words/2023-12.json";
import january2024 from "~~/data/words/2024-01.json";
import february2024 from "~~/data/words/2024-02.json";
import march2024 from "~~/data/words/2024-03.json";
import april2024 from "~~/data/words/2024-04.json";
import may2024 from "~~/data/words/2024-05.json";
import june2024 from "~~/data/words/2024-06.json";
import july2024 from "~~/data/words/2024-07.json";
import august2024 from "~~/data/words/2024-08.json";
import september2024 from "~~/data/words/2024-09.json";
import october2024 from "~~/data/words/2024-10.json";
import november2024 from "~~/data/words/2024-11.json";
import december2024 from "~~/data/words/2024-12.json";
import january2025 from "~~/data/words/2025-01.json";
import february2025 from "~~/data/words/2025-02.json";
import march2025 from "~~/data/words/2025-03.json";
import april2025 from "~~/data/words/2025-04.json";
import may2025 from "~~/data/words/2025-05.json";
import june2025 from "~~/data/words/2025-06.json";
import july2025 from "~~/data/words/2025-07.json";
import august2025 from "~~/data/words/2025-08.json";
import september2025 from "~~/data/words/2025-09.json";
import october2025 from "~~/data/words/2025-10.json";
import november2025 from "~~/data/words/2025-11.json";
import december2025 from "~~/data/words/2025-12.json";
import january2026 from "~~/data/words/2026-01.json";
import february2026 from "~~/data/words/2026-02.json";
import march2026 from "~~/data/words/2026-03.json";
import april2026 from "~~/data/words/2026-04.json";
import may2026 from "~~/data/words/2026-05.json";
import june2026 from "~~/data/words/2026-06.json";
import july2026 from "~~/data/words/2026-07.json";
import august2026 from "~~/data/words/2026-08.json";
import september2026 from "~~/data/words/2026-09.json";
import october2026 from "~~/data/words/2026-10.json";
import november2026 from "~~/data/words/2026-11.json";
import december2026 from "~~/data/words/2026-12.json";
import january2027 from "~~/data/words/2027-01.json";
import february2027 from "~~/data/words/2027-02.json";

/** Every month's entries as the files store them, oldest first. */
const STORED: StoredEntry[][] = [
  may2005 as StoredEntry[],
  june2005 as StoredEntry[],
  july2005 as StoredEntry[],
  august2005 as StoredEntry[],
  september2005 as StoredEntry[],
  october2005 as StoredEntry[],
  november2005 as StoredEntry[],
  december2005 as StoredEntry[],
  january2006 as StoredEntry[],
  february2006 as StoredEntry[],
  march2006 as StoredEntry[],
  april2006 as StoredEntry[],
  may2006 as StoredEntry[],
  june2006 as StoredEntry[],
  july2006 as StoredEntry[],
  august2006 as StoredEntry[],
  september2006 as StoredEntry[],
  october2006 as StoredEntry[],
  november2006 as StoredEntry[],
  december2006 as StoredEntry[],
  january2007 as StoredEntry[],
  february2007 as StoredEntry[],
  march2007 as StoredEntry[],
  april2007 as StoredEntry[],
  may2007 as StoredEntry[],
  june2007 as StoredEntry[],
  july2007 as StoredEntry[],
  august2007 as StoredEntry[],
  september2007 as StoredEntry[],
  october2007 as StoredEntry[],
  november2007 as StoredEntry[],
  december2007 as StoredEntry[],
  january2008 as StoredEntry[],
  february2008 as StoredEntry[],
  march2008 as StoredEntry[],
  april2008 as StoredEntry[],
  may2008 as StoredEntry[],
  june2008 as StoredEntry[],
  july2008 as StoredEntry[],
  august2008 as StoredEntry[],
  september2008 as StoredEntry[],
  october2008 as StoredEntry[],
  november2008 as StoredEntry[],
  december2008 as StoredEntry[],
  january2009 as StoredEntry[],
  february2009 as StoredEntry[],
  march2009 as StoredEntry[],
  april2009 as StoredEntry[],
  may2009 as StoredEntry[],
  june2009 as StoredEntry[],
  july2009 as StoredEntry[],
  august2009 as StoredEntry[],
  september2009 as StoredEntry[],
  october2009 as StoredEntry[],
  november2009 as StoredEntry[],
  december2009 as StoredEntry[],
  january2010 as StoredEntry[],
  february2010 as StoredEntry[],
  march2010 as StoredEntry[],
  april2010 as StoredEntry[],
  may2010 as StoredEntry[],
  june2010 as StoredEntry[],
  july2010 as StoredEntry[],
  august2010 as StoredEntry[],
  september2010 as StoredEntry[],
  october2010 as StoredEntry[],
  november2010 as StoredEntry[],
  december2010 as StoredEntry[],
  january2011 as StoredEntry[],
  february2011 as StoredEntry[],
  march2011 as StoredEntry[],
  april2011 as StoredEntry[],
  may2011 as StoredEntry[],
  june2011 as StoredEntry[],
  july2011 as StoredEntry[],
  august2011 as StoredEntry[],
  september2011 as StoredEntry[],
  october2011 as StoredEntry[],
  november2011 as StoredEntry[],
  december2011 as StoredEntry[],
  january2012 as StoredEntry[],
  february2012 as StoredEntry[],
  march2012 as StoredEntry[],
  april2012 as StoredEntry[],
  may2012 as StoredEntry[],
  june2012 as StoredEntry[],
  july2012 as StoredEntry[],
  august2012 as StoredEntry[],
  september2012 as StoredEntry[],
  october2012 as StoredEntry[],
  november2012 as StoredEntry[],
  december2012 as StoredEntry[],
  january2013 as StoredEntry[],
  february2013 as StoredEntry[],
  march2013 as StoredEntry[],
  april2013 as StoredEntry[],
  may2013 as StoredEntry[],
  june2013 as StoredEntry[],
  july2013 as StoredEntry[],
  august2013 as StoredEntry[],
  september2013 as StoredEntry[],
  october2013 as StoredEntry[],
  november2013 as StoredEntry[],
  december2013 as StoredEntry[],
  january2014 as StoredEntry[],
  february2014 as StoredEntry[],
  march2014 as StoredEntry[],
  april2014 as StoredEntry[],
  may2014 as StoredEntry[],
  june2014 as StoredEntry[],
  july2014 as StoredEntry[],
  august2014 as StoredEntry[],
  september2014 as StoredEntry[],
  october2014 as StoredEntry[],
  november2014 as StoredEntry[],
  december2014 as StoredEntry[],
  january2015 as StoredEntry[],
  february2015 as StoredEntry[],
  march2015 as StoredEntry[],
  april2015 as StoredEntry[],
  may2015 as StoredEntry[],
  june2015 as StoredEntry[],
  july2015 as StoredEntry[],
  august2015 as StoredEntry[],
  september2015 as StoredEntry[],
  october2015 as StoredEntry[],
  november2015 as StoredEntry[],
  december2015 as StoredEntry[],
  january2016 as StoredEntry[],
  february2016 as StoredEntry[],
  march2016 as StoredEntry[],
  april2016 as StoredEntry[],
  may2016 as StoredEntry[],
  june2016 as StoredEntry[],
  july2016 as StoredEntry[],
  august2016 as StoredEntry[],
  september2016 as StoredEntry[],
  october2016 as StoredEntry[],
  november2016 as StoredEntry[],
  december2016 as StoredEntry[],
  january2017 as StoredEntry[],
  february2017 as StoredEntry[],
  march2017 as StoredEntry[],
  april2017 as StoredEntry[],
  may2017 as StoredEntry[],
  june2017 as StoredEntry[],
  july2017 as StoredEntry[],
  august2017 as StoredEntry[],
  september2017 as StoredEntry[],
  october2017 as StoredEntry[],
  november2017 as StoredEntry[],
  december2017 as StoredEntry[],
  january2018 as StoredEntry[],
  february2018 as StoredEntry[],
  march2018 as StoredEntry[],
  april2018 as StoredEntry[],
  may2018 as StoredEntry[],
  june2018 as StoredEntry[],
  july2018 as StoredEntry[],
  august2018 as StoredEntry[],
  september2018 as StoredEntry[],
  october2018 as StoredEntry[],
  november2018 as StoredEntry[],
  december2018 as StoredEntry[],
  january2019 as StoredEntry[],
  february2019 as StoredEntry[],
  march2019 as StoredEntry[],
  april2019 as StoredEntry[],
  may2019 as StoredEntry[],
  june2019 as StoredEntry[],
  july2019 as StoredEntry[],
  august2019 as StoredEntry[],
  september2019 as StoredEntry[],
  october2019 as StoredEntry[],
  november2019 as StoredEntry[],
  december2019 as StoredEntry[],
  january2020 as StoredEntry[],
  february2020 as StoredEntry[],
  march2020 as StoredEntry[],
  april2020 as StoredEntry[],
  may2020 as StoredEntry[],
  june2020 as StoredEntry[],
  july2020 as StoredEntry[],
  august2020 as StoredEntry[],
  september2020 as StoredEntry[],
  october2020 as StoredEntry[],
  november2020 as StoredEntry[],
  december2020 as StoredEntry[],
  january2021 as StoredEntry[],
  february2021 as StoredEntry[],
  march2021 as StoredEntry[],
  april2021 as StoredEntry[],
  may2021 as StoredEntry[],
  june2021 as StoredEntry[],
  july2021 as StoredEntry[],
  august2021 as StoredEntry[],
  september2021 as StoredEntry[],
  october2021 as StoredEntry[],
  november2021 as StoredEntry[],
  december2021 as StoredEntry[],
  january2022 as StoredEntry[],
  february2022 as StoredEntry[],
  march2022 as StoredEntry[],
  april2022 as StoredEntry[],
  may2022 as StoredEntry[],
  june2022 as StoredEntry[],
  july2022 as StoredEntry[],
  august2022 as StoredEntry[],
  september2022 as StoredEntry[],
  october2022 as StoredEntry[],
  november2022 as StoredEntry[],
  december2022 as StoredEntry[],
  january2023 as StoredEntry[],
  february2023 as StoredEntry[],
  march2023 as StoredEntry[],
  april2023 as StoredEntry[],
  may2023 as StoredEntry[],
  june2023 as StoredEntry[],
  july2023 as StoredEntry[],
  august2023 as StoredEntry[],
  september2023 as StoredEntry[],
  october2023 as StoredEntry[],
  november2023 as StoredEntry[],
  december2023 as StoredEntry[],
  january2024 as StoredEntry[],
  february2024 as StoredEntry[],
  march2024 as StoredEntry[],
  april2024 as StoredEntry[],
  may2024 as StoredEntry[],
  june2024 as StoredEntry[],
  july2024 as StoredEntry[],
  august2024 as StoredEntry[],
  september2024 as StoredEntry[],
  october2024 as StoredEntry[],
  november2024 as StoredEntry[],
  december2024 as StoredEntry[],
  january2025 as StoredEntry[],
  february2025 as StoredEntry[],
  march2025 as StoredEntry[],
  april2025 as StoredEntry[],
  may2025 as StoredEntry[],
  june2025 as StoredEntry[],
  july2025 as StoredEntry[],
  august2025 as StoredEntry[],
  september2025 as StoredEntry[],
  october2025 as StoredEntry[],
  november2025 as StoredEntry[],
  december2025 as StoredEntry[],
  january2026 as StoredEntry[],
  february2026 as StoredEntry[],
  march2026 as StoredEntry[],
  april2026 as StoredEntry[],
  may2026 as StoredEntry[],
  june2026 as StoredEntry[],
  july2026 as StoredEntry[],
  august2026 as StoredEntry[],
  september2026 as StoredEntry[],
  october2026 as StoredEntry[],
  november2026 as StoredEntry[],
  december2026 as StoredEntry[],
  january2027 as StoredEntry[],
  february2027 as StoredEntry[],
];

/** Every month's entries, oldest first, each example's `ja` restored. */
const MONTHS: WordEntry[][] = STORED.map((m) =>
  restoredMonth(m, posReference.pos),
);

export const WORD_ENTRIES: readonly WordEntry[] = MONTHS.flat().sort((a, b) =>
  a.date.localeCompare(b.date),
);

/** Today's date in Japan (JST) — a new word opens at midnight there,
 *  the same calendar the seasonal theme follows. */
export function todayJst(now: Date = new Date()): string {
  return jstDate(now);
}

/** The entries open on `today` (dated on or before it), in catalogue order. A
 *  fresh array each call: the caller may sort or filter its copy. */
export function openWords(today: string): WordEntry[] {
  return WORD_ENTRIES.slice(0, countOnOrBefore(WORD_ENTRIES, today));
}

const readingsByTerm = memoByDay((today: string) => {
  const readings = new Map<string, string[]>();
  for (const { term, kana } of openWords(today))
    readings.set(term, [...(readings.get(term) ?? []), kana]);
  return readings;
}, todayJst);

/** The other readings of an entry's spelling, among the open words. */
export const otherReadings = (
  { term, kana }: Pick<WordEntry, "term" | "kana">,
  today: string = todayJst(),
): { alsoRead?: string[] } => {
  const others = (readingsByTerm(today).get(term) ?? []).filter(
    (reading) => reading !== kana,
  );
  return others.length ? { alsoRead: others } : {};
};

const BY_DATE: ReadonlyMap<string, WordEntry> = new Map(
  WORD_ENTRIES.map((e) => [e.date, e]),
);

/** How many of the date-sorted `entries` are dated on or before `date`
 *  (binary search). */
function countOnOrBefore(entries: readonly WordEntry[], date: string): number {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (entries[mid]!.date <= date) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function entryForDate(date: string): WordEntry | undefined {
  return BY_DATE.get(date);
}

/** The entry of a day that has arrived by `today`; an upcoming day has none. */
export const openEntryForDate = (
  date: string,
  today: string,
): WordEntry | undefined => (date <= today ? entryForDate(date) : undefined);

/** The newest entry that is open on `date` — the word a day shows while the
 *  catalogue has yet to reach it (the days before the first word are the only
 *  ones with nothing to show). */
export function latestEntryOnOrBefore(date: string): WordEntry | undefined {
  return WORD_ENTRIES[countOnOrBefore(WORD_ENTRIES, date) - 1];
}

/** The word for a day with no entry of its own and the lap it falls on.
 *
 *  Until the last written day the answer is the newest entry open on `date`,
 *  on lap 1. After it the words start again from the first one (a lap, 周):
 *  the day after the last entry shows the first word on lap 2, the next the
 *  second, and so on, then lap 3. The word depends only on the date, so every
 *  reader sees the same one, and every word shown has already been open. */
export function lapEntryForDate(
  date: string,
): { entry: WordEntry; lap: number } | undefined {
  const last = WORD_ENTRIES[WORD_ENTRIES.length - 1];
  if (!last || date <= last.date) {
    const entry = latestEntryOnOrBefore(date);
    return entry && { entry, lap: 1 };
  }
  const since = daysBetween(last.date, date) - 1;
  return {
    entry: WORD_ENTRIES[since % WORD_ENTRIES.length]!,
    lap: 2 + Math.floor(since / WORD_ENTRIES.length),
  };
}

/** The word of the day for a reader who studies one JLPT level.
 *
 *  Drawn from the words of `level` that have opened, in catalogue order, and
 *  chosen by the date alone (whole days since the first word, modulo the size of
 *  that pool), so every reader at the level sees the same word and nothing about
 *  a reader is stored. A level with no open word has none. A day past the last
 *  entry keeps drawing from that level's words only, as a fixed cycle. */
export function levelEntryForDate(
  level: JlptLevel,
  date: string,
): WordEntry | undefined {
  const first = WORD_ENTRIES[0];
  if (!first || date < first.date) return undefined;
  const levelEntries = ENTRIES_BY_LEVEL.get(level) ?? [];
  const size = countOnOrBefore(levelEntries, date);
  if (!size) return undefined;
  return levelEntries[daysBetween(first.date, date) % size];
}

/** The entries of each level, in catalogue (date) order. */
const ENTRIES_BY_LEVEL: ReadonlyMap<JlptLevel, readonly WordEntry[]> = (() => {
  const map = new Map<JlptLevel, WordEntry[]>();
  for (const e of WORD_ENTRIES) {
    const list = map.get(e.level) ?? [];
    list.push(e);
    map.set(e.level, list);
  }
  return map;
})();

/** An open word as the pages list it: enough to name it and link to its day. */
export const refOf = (e: WordEntry): PartWordRef => ({
  date: e.date,
  term: e.term,
  kana: e.kana,
  meaning: e.meaning,
  stratum: e.stratum,
});

/** An entry as GET /api/daily-word returns it, as the payload. */
export function payloadFor(entry: WordEntry): DailyWordPayload {
  return { entry };
}
