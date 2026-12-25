<template>
  <DocsBook slug="learning">
    <template #lede>
      How to learn with NipponDaily: pick a level, find words to start with,
      check yourself with flashcards, and read the pitch accent (where the voice
      rises and falls). All of that keeps nothing about you, unless you set up
      the reviews on a copy of your own: then your answers are kept for you
      alone and add up to your progress. What each term means is in
      <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>.
    </template>

    <h2 id="level">Study one level</h2>
    <p>
      The front page opens one word a day. Above it, level links ({{
        levelLinks
      }}) show today's word from that level alone. The date alone picks it, and
      the level is kept in the address (<code>/?level={{ firstLevel }}</code
      >) and nowhere else. What a level is, is under
      <NuxtLink to="/docs/reading#level">The JLPT level</NuxtLink>; how the word
      is chosen is in <NuxtLink to="/docs/words">Daily words</NuxtLink>.
    </p>

    <h2 id="starting">Find words to start with</h2>
    <p>
      Explore opens on a short introduction and a row of starting points when
      nothing is searched or filtered yet: a few ready-made searches for a
      reader with no question. Each applies its filters in one tap and is named
      from the same labels the filters use, so you can then narrow it further.
      Once anything is searched or picked, the introduction and the row give way
      to the results, with the active filters shown as chips that each remove
      themselves; on a phone the filter buttons fold behind one toggle and the
      search stays in view.
    </p>

    <h2 id="flashcards">Flashcards</h2>
    <h3 id="flashcards-deck">Where the deck comes from</h3>
    <p>
      The Learn page (<code>{{ learnPath }}</code
      >) turns the words that have opened into a deck of flashcards. Pick a
      level ({{ levelLinks }}); like the front page's level, it is kept in the
      address (<code>{{ learnPath }}?level={{ firstLevel }}</code
      >) and nowhere else.
    </p>
    <p>
      A word page links to the cards at its own level (“Practise N5 words with
      flashcards”, or whichever its level is), and Explore offers its matches as
      a deck (“Practise these words as flashcards”), carrying its filters in the
      same address. Choosing another level starts at its first set, and every
      level an Explore link carried counts as picked. Any other filter an
      Explore link carried is named in a line above the card.
    </p>
    <h3 id="flashcards-sets">Sets and jumping</h3>
    <p>
      A deck is dealt in sets of {{ LEARN_SET_SIZE }} words, the order Explore
      would list them in, so no word is out of reach: the set is in the address
      too (<code>{{ learnPath }}?set=2</code>; the first set is the plain
      address). A deck of more than one set says which it is (“Set 2 of N, words
      {{ LEARN_SET_SIZE + 1 }} to {{ 2 * LEARN_SET_SIZE }} of …”) and links to
      the previous and next set, keeping the filters.
    </p>
    <ul>
      <li>
        A “Go to set” box opens any set by its number (past the last, the last;
        anything that is not a whole number from 1 says so, and a jump moves
        focus to the new set's caption).
      </li>
      <li>A set past the last says so and leads back to the first.</li>
      <li>
        At the last card of a set it says that “Next” starts the set again and
        points to the next set.
      </li>
    </ul>
    <h3 id="flashcards-styles">Ways to answer</h3>
    <p>
      “Answer” sets how every deck asks, words, kana and reviews alike:
      {{ stylesText }}. On a phone, held either way, the word and kana decks
      fold “Face up” and “Answer” behind one “Card options” button, which names
      what is chosen.
    </p>
    <ul>
      <li>
        “{{ styleLabel.choose }}” shows a few answers to pick from, by tap or by
        the number keys. The wrong ones are other cards' own answers, from the
        same deck and near in level, and never one that could also be right (a
        shared meaning, spelling or reading). A wrong pick is told apart from
        the right one: the card says which word, kanji or kana it belongs to.
      </li>
      <li>
        “{{ styleLabel.type }}” asks for the reading, typed in kana as it is
        spelled or in romaji as it sounds, a long vowel doubled or with its mark
        (<code>koohii</code>, <code>kōhī</code>); the ～ of a prefix or suffix
        and a note in brackets may be left out; for a kana, its sound. A card
        that already shows the reading, or that asks for a kana by its sound,
        offers choices instead.
      </li>
      <li>
        “{{ styleLabel.flip }}” only turns the card. “Show the answer” does so
        in every style.
      </li>
    </ul>
    <h3 id="flashcards-cards">Using the cards</h3>
    <ul>
      <li>
        Choose which side faces up: {{ modesText }}. Say the answer to yourself,
        then answer in the style you picked or tap “Show the answer” for the
        rest of the card (the side that faced up is not repeated), its level, a
        link to the word's own page and a “Show a sentence” button, which asks
        for that word's first example sentence only when pressed, with its
        Tatoeba credit, and “Try again” if it fails. A word spelled in kana
        alone is left out of “Reading → word”, since its reading would give the
        answer away. The cards show only what the word's entry already says.
      </li>
      <li>
        “Next” and “Previous” move through the deck. The left and right arrow
        keys do the same when focus is in the deck or nowhere on the page (in
        the “Go to set” box they move the caret instead), and Enter and Space
        turn the card there too. Once a question is answered, focus still on it,
        they go on to the next card. Each card starts face down, with focus on
        the turn button. The last card says it is the last, and after it comes
        the first. “Shuffle” deals the same cards in a new order and “In order”
        takes them back. Changing the side that faces up keeps the place, except
        to or from “Reading → word”, whose deck differs (it leaves out the
        kana-only words of that set).
      </li>
      <li>
        The turn button stays where it is when pressed, so keyboard focus stays
        on it, and the answer settles in without motion when the system asks for
        reduced motion. An answer that opens off the screen is scrolled into
        view.
      </li>
    </ul>
    <p>
      Nothing is saved (no score, no tally of what you knew) unless this is your
      own copy with <a href="#practice">the reviews set up</a>. Your place (the
      card, the order and the side facing up, for each deck and set, and the way
      to answer) is held only in the tab's memory while you move about the site,
      so a word's page and Back return you to it with the card face down. It is
      never in the address, a cookie or storage, and a reload or a new tab
      starts at the first card; the page says so.
    </p>

    <h2 id="reviews">Reviews, on your own copy</h2>
    <p>
      On a copy you run, you can also learn by spaced repetition: a word, a
      kanji or a kana you know comes back after a growing number of days, and
      one you forgot comes back the same day. Beside “Words” (the flashcards
      above), “Kanji” and “Kana”, the Learn page then has “Today”, the reviews,
      which it opens with. A level, a set or an Explore search in the address
      always opens “Words”. The reviews answer only you, the copy's owner, and
      are off, with no “Today”, unless the server is set up for them (<NuxtLink
        to="/docs/development#reviews"
        >Setting up the reviews</NuxtLink
      >). Anyone else who opens your copy gets the flashcards, and nothing is
      kept for them.
    </p>
    <p>
      “Today” has three decks, “Words”, “Kanji” and “Kana”, each with a schedule
      of its own and the number of cards it has left today. The deck is in the
      address (<code>{{ todayPath("kanji") }}</code
      >). A word asks for its meaning, or for its reading when you type; one
      that already stays away {{ REVIEW_GROWING_DAYS }} days or longer shows its
      meaning and asks which word it is. A kanji asks for its meaning, or,
      typed, for any one of its readings, a kun reading with its okurigana or
      without; a kana for its sound. When a deck is done, buttons lead on to
      those that still have cards.
    </p>
    <ul>
      <li>
        A new card is shown before it is asked: its answer is open from the
        start, a word with an example sentence. “Got it” asks for it
        {{ REVIEW_RETRY_GAP }} cards later, or sooner in a short set. “I know it
        already” asks at once, and a right answer then puts it off for days
        instead of until tomorrow. Nothing is saved until it is answered, so a
        card you only looked at is still new.
      </li>
      <li>
        When you choose or type an answer, the review saves it automatically
        (right moves the card ahead, wrong asks it again today) and shows a
        single “Next” button so you can move on right away. Enter or Space moves
        on too, unless a link or another button has focus, which keeps its own
        keys.
      </li>
      <li>
        When you only turn the card, pick {{ gradesText }} (keys 1 and 2). “Show
        a sentence” works as on the other cards.
      </li>
      <li>
        A word you chose or typed wrong opens its example sentence by itself. A
        kanji's answer shows up to {{ REVIEW_KANJI_WORDS }} words written with
        it, those you have begun first.
      </li>
      <li>
        “{{ REVIEW_GRADES[0].label }}” asks the card once more after a few
        others and starts its days over. “{{ REVIEW_GRADES[1].label }}” puts it
        off further each time, and never past
        {{ REVIEW_MAX_INTERVAL_DAYS }} days. A card you still knew after its day
        had passed is put off further than one you answered on time, and one you
        missed before comes back less often again as you go on knowing it. On a
        card that is not due yet it changes nothing.
      </li>
      <li>
        Cards come in sets of up to {{ REVIEW_SESSION_LIMIT }} due ones, with
        the day's new ones spread among them. When more are due, “Next set”
        brings them, and the new ones wait for the last set.
      </li>

      <li>
        Up to {{ newPerDay }} join a day, and fewer while under {{ paceUnder }}%
        of the last {{ PROGRESS_RECENT_DAYS }} days' answers were right; the
        page says so when it slows down. The words come from the level, the
        kanji from the school grade and the kana from the script in the address,
        which “New words from” and its like pick. New words come from the
        easiest level first, new kanji from the words you have begun, then in
        the order of how many words use them, new kana in the order of the
        chart. A card already begun comes back whatever it is of.
      </li>
      <li>
        Each answer is saved as it is given, so the reviews go on from any
        device you sign in on. The day turns at midnight in Japan, like the rest
        of the site.
      </li>
      <li>
        After the last card the page says how many cards you answered, how many
        were right and what they earned, lists those you missed with their
        meanings and pages, and links to your progress, to a revision and to the
        free cards. A teacher's flower (<span lang="ja">はなまる</span>) is
        drawn beside a set with no miss, or once the day's goal is met.
      </li>
      <li>
        When an answer is not saved, the card stays and can be answered again,
        and the bar of buttons at the foot of the screen says so. “Sign in
        again” is offered beside it when the reviews could not be reached.
      </li>
    </ul>

    <h3 id="revision">Revision</h3>
    <p>
      “Revise your weakest words”, at the end of a set and on the progress page,
      opens up to {{ REVIEW_SESSION_LIMIT }} cards you have begun, that are not
      due today and that you do not know well yet: those you forgot most often
      first, then those that come back soonest. A right answer leaves their days
      as they were, a miss brings the card back into today's reviews. The
      address is <code>{{ revisePath("word") }}</code>, and each deck has its
      own.
    </p>

    <h3 id="streak">Streak, goal and stamps</h3>
    <p>
      One answer, in the reviews or on the free flashcards, makes a day count.
      The line over the reviews shows the days in a row and how far today is
      from the goal of {{ DAILY_GOAL }} answers. It is there to cheer you on and
      nothing else: no answer is ever refused, nothing runs out, and nothing
      asks you to come back.
    </p>
    <ul>
      <li>
        <strong>Rest days.</strong> One missed day in {{ STREAK_REST_DAYS }} is
        a rest: it does not count, and it does not break the streak. A second
        one begins a new streak, and the longest is kept.
      </li>
      <li>
        <strong>Points and rank.</strong> A right answer earns
        {{ ANSWER_POINTS.knew }} points and a miss {{ ANSWER_POINTS.missed }}.
        They only ever add up, and each rank takes a little more than the one
        before.
      </li>
      <li>
        <strong>Stamps</strong> mark what you reached: the longest streak, the
        answers given, and the words, kanji and kana you know well.
      </li>
    </ul>
    <p>
      All of it is worked out from the answers already saved, so nothing more is
      kept, and it answers only you. A visitor has no streak.
    </p>

    <h3 id="progress">Progress</h3>
    <p>
      The person button in the header (on a phone, “Your progress” in the menu)
      opens what is left today and what your answers add up to across words,
      kanji and kana. It counts again when you come back to it, and says so if
      that fails. Its views ({{ progressViews }}) are links, so the view is in
      the address (<code>{{ progressKanjiPath }}</code
      >) and nowhere else.
    </p>
    <ul>
      <li>
        “{{ progressView.all }}” is for what to do next. It opens with what is
        left today (the words, kanji and kana due, those overdue included, and
        the new ones still to come) and what you have answered so far. When
        nothing is left it says when the next card is due. Under it are your
        <a href="#streak">streak</a>, the last {{ PROGRESS_RECENT_DAYS }} days
        beside the {{ PROGRESS_RECENT_DAYS }} before them, an “At a glance” card
        each for words, kanji and kana, the cards due in the next
        {{ PROGRESS_AHEAD_DAYS }} days, the words forgotten most often, each
        with how well you know it now, and your stamps. “Your path” shows the
        levels, easiest first, and marks the one new words come from.
      </li>
      <li>
        “{{ progressView.words }}” has the totals since you began, how well you
        know the words, each level's share, and a chart of the answers of the
        last {{ PROGRESS_DAYS }} days. Point at a day, tap it or slide sideways
        along the chart to read it, or use the arrow keys, Home and End; “Show
        the numbers” has them all as a table.
      </li>
      <li>
        “{{ progressView.kanji }}” and “{{ progressView.kana }}” open with their
        own reviews: what is left today, how many you have begun and know well,
        the answers of the last {{ PROGRESS_DAYS }} days and those forgotten
        most often. Below, they count the distinct kanji and kana in the
        reviewed words: the kanji by school grade too, and the kana with a list
        of those not seen yet.
      </li>
      <li>
        In every view a bar is pale for what you have seen and solid for what
        you know well (away {{ REVIEW_KNOWN_DAYS }} days or longer), with a key
        beside it. The name of a level or grade opens its flashcards.
      </li>
    </ul>
    <p>
      Seen, well known and due come from the reviews alone. What you answer on
      the free flashcards is under “Flashcard practice” in the view of what they
      teach: how many different cards you answered, how many you knew the last
      time, and those you missed. The first view adds the last days' practice.
      Like the reviews, the page answers only you.
    </p>

    <h3 id="practice">Answers on the free flashcards</h3>
    <p>
      Once you are signed in, the “Words”, “Kanji” and “Kana” cards save your
      answers too, and the line under the deck says so. A chosen or typed answer
      is saved as it is given; after a card you only turned, pick
      {{ gradesText }} (keys 1 and 2), or “Next” to leave it out. They never
      change when a word comes back in the reviews. An answer that could not be
      sent waits in the tab, with “Try again”. Anyone else's answers stay in
      their browser.
    </p>

    <h2 id="kana">Learn the kana</h2>
    <p>
      The kana guide (<code>/kana</code>) sets each hiragana beside its katakana
      with a way to remember its shape, under a chart whose every sound jumps to
      its own card, with each kana's stroke order one tap away (drawn a stroke
      at a time, from KanjiVG) and the pitch accent of the example words in the
      sections below, and “Kana” on the Learn page (<code>{{ kanaPath }}</code
      >) deals the same kana as flashcards: hiragana, katakana (<code
        >{{ kanaPath }}&amp;script=katakana</code
      >) or both, with the kana or its sound face up. They work as the word
      cards do.
    </p>

    <h2 id="kanji">Learn the kanji</h2>
    <p>
      “Kanji” on the Learn page (<code>{{ kanjiCardsPath }}</code
      >) deals the kanji as flashcards by school grade, each primary grade a
      deck of its own (<code>{{ kanjiCardsPath }}&amp;grade=1</code>), with the
      character or its KANJIDIC2 meanings face up. They are turned, not answered
      from choices, and otherwise work as the word cards do.
    </p>
    <p>
      A kanji page gives KANJIDIC2's on'yomi and kun'yomi, then every word so
      far written with it. A “Hide the readings” switch under “Test yourself”
      hides the kanji's readings, the readings of the words under it and their
      tags, so you can say them first. It resets with the next kanji and keeps
      nothing.
    </p>
    <p>
      A word is tagged {{ KANJI_TERMS.onyomi.label }} or
      {{ KANJI_TERMS.kunyomi.label }} where one of its own parts is this kanji
      and that part's reading is one of the kanji's readings above. Where it is
      not, no tag is shown, rather than a guess. The terms are explained under
      <NuxtLink to="/docs/reading#kanji">Kanji readings</NuxtLink>.
    </p>
    <p>
      The kanji index lists the kanji by how often they turn up in the words,
      or, with “School grade” (<code>/kanji?by=grade</code>), by the grade
      KANJIDIC2 gives them, in teaching order: from “{{ gradeFirst }}” through
      “{{ gradeSecondary }}” and “{{ gradeNames }}”, to the kanji with “{{
        KANJI_UNGRADED_LABEL
      }}”. A box at the top finds a kanji as you type: type it, or paste a word
      to find each of its kanji, or name a school grade. The parts index has the
      same box, which also takes a reading in kana or romaji. The box searches
      only what the index already holds, so it does not look in meanings, and
      what it finds is in the address (<code>?q=</code>), so it is a link and
      nothing is stored. The longer lists start folded behind “Show all”.
    </p>

    <h2 id="pitch">Read the pitch accent</h2>
    <p>
      The pitch accent section of a word page is written to be read without
      knowing the names. A one-line key sits above the diagram: a line over a
      kana means the voice is high there, and ↓ marks where it drops. The fall
      is also named by its kana and beat (“falls after
      <span lang="ja">が</span> (beat 2)”), and the same contour is written out
      in words for a screen reader. A “How to read the diagram” note under it
      says that a kana with no line is low and that with no ↓ the pitch stays
      high to the end. It also says what a mora is:
    </p>
    <p><JaText :text="MORA_NOTE" /></p>
    <p>
      The names of the patterns (flat, head-high and the rest) are under
      <NuxtLink to="/docs/reading#pitch">Pitch accent</NuxtLink>. Where the
      sources do not agree on an accent, the page shows only what they share and
      says what each gave; the rules are in
      <NuxtLink to="/docs/words">Daily words</NuxtLink>.
    </p>

    <p>
      Next, <NuxtLink to="/docs/reading">Reading a word page</NuxtLink> explains
      each part of a word's page.
    </p>
  </DocsBook>
</template>

<script setup lang="ts">
import DocsBook from "../../components/DocsBook.vue";
import JaText from "../../components/JaText.vue";
import { revisePath, todayPath } from "../../utils/seo";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { andList } from "~~/shared/count";
import {
  ANSWER_POINTS,
  DAILY_GOAL,
  LEARN_SET_SIZE,
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_RECENT_DAYS,
  REVIEW_GROWING_DAYS,
  REVIEW_KANJI_WORDS,
  REVIEW_KNOWN_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_PACE,
  REVIEW_RETRY_GAP,
  REVIEW_SESSION_LIMIT,
  STREAK_REST_DAYS,
} from "~~/shared/limits";
import {
  KANA_CARDS_PATH,
  KANJI_CARDS_PATH,
  PROGRESS_VIEWS,
  SECTION_PATHS,
} from "~~/shared/nav";
import { CARD_DECKS, REVIEW_GRADES, cardNoun } from "~~/shared/review";
import {
  KANJI_TERMS,
  KANJI_UNGRADED_LABEL,
  kanjiGradeLabel,
} from "~~/shared/word-labels";
import { MORA_NOTE } from "../../utils/pitch";
import { CARD_STYLES, LEARN_MODES } from "../../utils/learn";

const newPerDay = andList(
  CARD_DECKS.map((d) => `${REVIEW_NEW_PER_DAY[d]} new ${cardNoun(d, 2)}`),
);
const paceUnder = Math.max(...REVIEW_PACE.map((p) => p.under));
const gradesText = andList(REVIEW_GRADES.map((g) => `“${g.label}”`));

const progressViews = andList(PROGRESS_VIEWS.map((v) => `“${v.label}”`));
const progressView = Object.fromEntries(
  PROGRESS_VIEWS.map((v) => [v.id, v.label]),
) as Record<(typeof PROGRESS_VIEWS)[number]["id"], string>;
const progressKanjiPath = PROGRESS_VIEWS.find((v) => v.id === "kanji")!.to;

const levelLinks = ["All", ...JLPT_LEVELS].join(", ");
const firstLevel = JLPT_LEVELS[0];
const learnPath = SECTION_PATHS.learn;
const kanaPath = KANA_CARDS_PATH;
const kanjiCardsPath = KANJI_CARDS_PATH;
const stylesText = andList(CARD_STYLES.map((s) => `“${s.label}”`));
const styleLabel = Object.fromEntries(
  CARD_STYLES.map((s) => [s.id, s.label]),
) as Record<(typeof CARD_STYLES)[number]["id"], string>;
const modesText = andList(LEARN_MODES.map((m) => `“${m.label}”`));
const gradeFirst = kanjiGradeLabel(1);
const gradeSecondary = kanjiGradeLabel(8);
const gradeNames = kanjiGradeLabel(9);
</script>
