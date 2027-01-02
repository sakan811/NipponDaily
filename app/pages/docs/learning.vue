<template>
  <DocsBook slug="learning">
    <template #lede>
      How to study for the JLPT with NipponDaily: practise with flashcards, let
      the reviews bring back what you learned, and watch your progress grow.
      What each term on a word's page means is in
      <NuxtLink to="/docs/reading">Reading a word page</NuxtLink>.
    </template>

    <h2 id="exam">What the exam asks, and what helps</h2>
    <p>
      The vocabulary part of the JLPT does not only ask what a word means. Its
      <a :href="JLPT_ITEMS_URL" target="_blank" rel="noopener noreferrer"
        >organisers list</a
      >
      these questions:
    </p>
    <ul>
      <li v-for="item in JLPT_VOCABULARY_ITEMS" :key="item.id">
        {{ item.asks }} ({{ andList(item.levels) }})
      </li>
    </ul>
    <p>
      The flashcards and the reviews practise how a word is read, how it is
      written and which word fits a sentence. The exam also tests grammar,
      reading and listening, which this app does not teach: study those with
      other material.
    </p>
    <p>The reviews follow what studies of learning words have found:</p>
    <ul>
      <li v-for="study in RESEARCH" :key="study.url">
        {{ study.found }} <strong>Here:</strong> {{ study.does }} (<a
          :href="study.url"
          target="_blank"
          rel="noopener noreferrer"
          >{{ study.cite }}</a
        >)
      </li>
    </ul>
    <p>
      So a little every day goes further than a long day now and then. The
      studies tested learners of several languages, not this app, and none of
      them says when you will pass.
    </p>

    <h2 id="level">Study one level</h2>
    <p>
      The front page opens one word a day. The level links above it ({{
        levelLinks
      }}) show today's word from that level alone, kept in the address (<code
        >/?level={{ firstLevel }}</code
      >). What a level is, is under
      <NuxtLink to="/docs/reading#level">The JLPT level</NuxtLink>; how the word
      is chosen is in <NuxtLink to="/docs/words">Daily words</NuxtLink>.
    </p>

    <h2 id="starting">Find words to start with</h2>
    <p>
      Explore opens with a row of starting points: ready-made searches, each one
      tap, for when you do not know where to begin. Once you search or pick
      something they give way to the results, and each active filter is a chip
      that removes itself. On a phone the filter buttons fold behind one toggle.
    </p>

    <h2 id="flashcards">Flashcards</h2>
    <h3 id="flashcards-deck">Where the deck comes from</h3>
    <p>
      The Learn page (<code>{{ learnPath }}</code
      >) turns the words that have opened into flashcards. Pick a level ({{
        levelLinks
      }}), which is kept in the address (<code
        >{{ learnPath }}?level={{ firstLevel }}</code
      >). A word page links to the cards at its own level. Explore offers the
      words it finds as a deck, with its filters kept in the address and named
      above the card. Choosing another level starts at its first set.
    </p>
    <h3 id="flashcards-sets">Sets and jumping</h3>
    <p>
      A deck is dealt in sets of {{ LEARN_SET_SIZE }} words, in Explore's order.
      The set is in the address (<code>{{ learnPath }}?set=2</code>), and the
      page says which it is and links to the ones before and after. “Go to set”
      opens any set by its number: past the last it opens the last, and anything
      but a whole number from 1 says so. An address past the last set says so
      and leads back to the first. At the last card of a set, “Next” starts the
      set again, and the page points to the next set.
    </p>
    <h3 id="flashcards-styles">Ways to answer</h3>
    <p>
      “Answer” sets how the words, the kana and the reviews ask:
      {{ stylesText }}. On a phone, held either way, these choices are behind a
      “Card options” button, which names what is chosen. For the kanji, the
      button holds the side facing up and the grade.
    </p>
    <ul>
      <li>
        “{{ styleLabel.choose }}” shows a few answers to pick from, by tap or
        number key. The wrong ones come from the same deck, near in level, and
        never one that could also be right. After a wrong pick the card says
        which word, kanji or kana it belongs to. When you choose between written
        words or readings, those that end like the right one come first, then
        those that share a kanji with it.
      </li>
      <li>
        “{{ styleLabel.type }}” asks for the reading in kana or romaji, a long
        vowel doubled or with its mark (<code>koohii</code>, <code>kōhī</code>);
        for a kana, its sound. The ～ of a prefix or suffix and a note in
        brackets may be left out. A card that already shows the reading, or asks
        for a kana by its sound, offers choices instead.
      </li>
      <li>
        “{{ styleLabel.flip }}” only turns the card, and you say whether you
        knew it. In the other styles “Show the answer” counts as a miss.
      </li>
    </ul>
    <h3 id="flashcards-cards">Using the cards</h3>
    <ul>
      <li>
        <strong>Sides.</strong> Choose which side faces up: {{ modesText }}. The
        answer shows the rest of the card, its level and a link to the word's
        page. “Show a sentence” loads the word's first example sentence with its
        Tatoeba credit. “Word → reading” and “Reading → word” leave out words
        spelled in kana alone, since one side would give the other away.
      </li>
      <li>
        <strong>Moving.</strong> “Next” and “Previous”, or the left and right
        arrow keys, move through the deck; after the last card comes the first.
        “Shuffle” deals the cards in a new order and “In order” takes them back.
      </li>
      <li>
        <strong>Keyboard.</strong> Enter and Space turn the card and, once a
        question is answered, go on to the next. In the “Go to set” box the
        arrow keys move the caret. Focus stays on the turn button, and an answer
        that opens off the screen is scrolled into view, without motion if your
        system asks for less.
      </li>
    </ul>
    <p>
      Your answers are saved only with
      <a href="#practice">the reviews set up</a>. Your place in each deck is
      held in the tab's memory, so Back from a word's page returns you to your
      card, face down. A reload or a new tab starts at the first card.
    </p>

    <h2 id="reviews">Reviews</h2>
    <p>
      The reviews help you keep what you learn, by spaced repetition. A word, a
      kanji or a kana you know comes back after a growing number of days. One
      you missed comes back the same day. They save your answers, and your
      streak and progress are counted from them.
    </p>
    <p>
      With the reviews set up (<NuxtLink to="/docs/development#reviews"
        >Setting up the reviews</NuxtLink
      >), the Learn page opens with “Today”, beside the flashcards. A level, a
      set or an Explore search in the address opens “Words” instead. When they
      are not set up, or you are not signed in, the flashcards still work and
      save nothing.
    </p>
    <p>These words mean the same on every page:</p>
    <ul>
      <li>
        <strong>New:</strong> a card you have not answered in a review yet.
      </li>
      <li>
        <strong>Started:</strong> a card you have answered in a review at least
        once.
      </li>
      <li>
        <strong>Due:</strong> a started card whose day has come, or passed.
      </li>
      <li>
        <strong
          >{{ STAGE_LABELS.learning }}, {{ STAGE_LABELS.growing }},
          {{ STAGE_LABELS.known }}:</strong
        >
        how firmly a started card has settled, by the days it now stays away:
        under {{ REVIEW_GROWING_DAYS }}, from {{ REVIEW_GROWING_DAYS }}, and
        from {{ REVIEW_KNOWN_DAYS }}.
      </li>
      <li>
        <strong>Seen:</strong> the pale part of a progress bar: the words you
        have started, and the kanji and kana you have met in them.
      </li>
    </ul>

    <h3 id="today">Today's reviews</h3>
    <p>
      “Today” has three decks, “Words”, “Kanji” and “Kana”, each with a schedule
      of its own and the number of cards it has left today. The deck is in the
      address (<code>{{ todayPath("kanji") }}</code
      >), and when one is done, buttons lead on to the others.
    </p>
    <ul>
      <li>
        <strong>What a card asks.</strong> “Ask” starts at “{{ MIXED.label }}”.
        “Choose” and “Flip” then ask each card in any of the ways listed below
        that it has, from its first review on. Another day can bring another
        way. “Type” asks a word or a kanji for its reading, and a kana for its
        sound. For a kanji any one reading will do, with or without its
        okurigana (the kana written after the kanji).
      </li>
      <li>
        <strong>Pick what the cards ask.</strong> Pick another way than “{{
          MIXED.label
        }}” and every card of the deck is asked like that, new ones too. A card
        that lacks what the way needs is asked the plain way. Your pick lasts
        until you reload the page.
      </li>
      <li>
        <strong>Words:</strong> {{ wordWays }}. “{{ wordWay.alike }}” offers the
        meanings of words that share a kanji with it. “{{ wordWay.tiles }}” has
        you put the reading together from kana, with a few that do not belong.
        “{{ wordWay.gap }}” asks which word fits a sentence, shown with its
        translation. “{{ MIXED.label }}” asks for a reading, a spelling or a
        sentence only at the levels where the exam does.
      </li>
      <li>
        <strong>Kanji:</strong> {{ kanjiWays }}. “{{ kanjiWay.alike }}” shows
        the meanings and offers the kanji that share the most shapes. “{{
          kanjiWay.gap
        }}” leaves the kanji out of a word, and its look-alikes are the wrong
        choices.
      </li>
      <li>
        <strong>Kana:</strong> {{ kanaWays }}. “{{ kanaWay.alike }}” gives the
        sound and offers kana that are easily mixed up, such as
        <span lang="ja">シ</span> and <span lang="ja">ツ</span>. “{{
          kanaWay.pair
        }}” asks for the same sound in the other script.
      </li>
      <li>
        <strong>New cards</strong> are shown before they are asked. “Got it”
        asks {{ REVIEW_RETRY_GAP }} cards later, or sooner in a short set. “I
        know it already” asks at once, and a right answer then puts the card off
        for days instead of until tomorrow. A card you only looked at stays new.
      </li>
      <li>
        <strong>Answers</strong> you choose or type are saved at once, and
        “Next” (or Enter or Space) moves on. “Show the answer” before you
        answered such a card saves it as missed. After a card that is only
        turned, pick {{ gradesText }} (keys 1 and 2).
      </li>
      <li>
        <strong>“{{ REVIEW_GRADES[0].label }}”</strong> brings the card back
        after a few others and starts its days over. A word you chose or typed
        wrong opens its example sentence by itself. If you picked a wrong
        answer, it is offered again when the card next asks for the same thing,
        on a later day too. That way you learn to tell the two apart. This ends
        once you know the card well. The list at the end of the set names your
        pick too, and undoing the answer forgets it.
      </li>
      <li>
        <strong>“{{ REVIEW_GRADES[1].label }}”</strong> puts the card off
        further each time, up to {{ REVIEW_MAX_INTERVAL_DAYS }} days, and
        further still if you knew it after its day had passed. On a card that is
        not due yet it changes nothing. A card you missed before comes back less
        often again as you go on knowing it.
      </li>
      <li>
        <strong>Days that fit your memory.</strong> The reviews aim for about
        {{ REVIEW_RECALL_GOAL }}% remembered when a card's day comes. They look
        at up to {{ REVIEW_RECALL_ANSWERS }} of a deck's last answers to cards
        you had known at least twice in a row. If you remember more than the
        aim, cards stay away up to {{ recallMost }}% longer. If you forget more,
        they come back up to {{ recallLeast }}% sooner. This starts once
        {{ REVIEW_PACE_LEAST_ANSWERS }} of those answers were given on the day
        the card was due, or soon after. Answers given long after that day, as
        after a break, are left out. The progress page says where each deck
        stands.
      </li>
      <li>
        <strong>Sets</strong> hold up to {{ REVIEW_SESSION_LIMIT }} due cards,
        with the day's new ones spread among them. When more are due, the cards
        that would fade most by tomorrow come first, “Next set” brings the
        others, and the new ones wait for the last set.
      </li>
      <li>
        <strong>New cards a day:</strong> up to {{ newPerDay }}. You get fewer
        while under {{ paceUnder }}% of the last
        {{ PROGRESS_RECENT_DAYS }} days' answers were right, and the page says
        so. That needs at least {{ REVIEW_PACE_LEAST_ANSWERS }} answers in those
        days. You can pick the level, school grade or script they come from.
        Otherwise words start from the easiest level, the most used first, kanji
        from the words you have started, then the most used, and kana from the
        top of the chart. A started card comes back whatever you pick.
      </li>
      <li>
        <strong>The end of a set</strong> says how many cards you answered, how
        many were right and what they earned, and lists those you missed. A
        teacher's flower (<span lang="ja">はなまる</span>) is drawn beside a set
        with no miss, or once the day's goal is met.
      </li>
      <li>
        <strong>“Undo last answer”</strong>, under the next card, takes back the
        answer you just gave: the card returns to where it stood and is asked
        again. Only the newest answer of the set can be undone.
      </li>
      <li>
        <strong>If an answer is not saved</strong>, the page says so and the
        card stays, so you can answer it again. When the reviews could not be
        reached, there is also a “Sign in again” link.
      </li>
    </ul>
    <p>
      You can go on from any device you sign in on. The day turns at midnight in
      Japan. A kanji's answer, here and on the flashcards, shows up to
      {{ CARD_READINGS }} readings of each kind and {{ REVIEW_KANJI_WORDS }}
      words written with it; the kanji's page lists the rest.
    </p>

    <h3 id="quick">Quick review</h3>
    <p>
      “Quick review”, over today's cards, is for a lazy day. It asks up to
      {{ REVIEW_QUICK_LIMIT }} due cards, those that would fade most by tomorrow
      when more are waiting, and brings in no new ones. Each card is asked the
      plain way with answers to pick from, whatever “Ask” and “Answer” say. The
      answers count like any others, towards the streak too, and the cards you
      leave stay in today's reviews. The address is
      <code>{{ quickPath("word") }}</code>, and each deck has its own.
    </p>

    <h3 id="revision">Revision</h3>
    <p>
      “Revise your weakest words”, at the end of a set and on the progress page,
      opens up to {{ REVIEW_SESSION_LIMIT }} cards you have started but do not
      know well yet. Cards due today are left out. Those you forgot most often
      come first, then those with the fewest days between reviews. A right
      answer leaves a card's days as they were; a miss brings it back into
      today's reviews. The address is <code>{{ revisePath("word") }}</code>, and
      each deck has its own.
    </p>

    <h3 id="streak">Streak, goal, rank and stamps</h3>
    <p>
      Your streak is the days you studied in a row. One saved answer, in the
      reviews or on the free flashcards, makes a day count. The goal is
      {{ DAILY_GOAL }} answers a day; missing it does not end the streak. The
      line over the reviews shows both. They are there to cheer you on: study as
      much or as little as you like.
    </p>
    <ul>
      <li>
        <strong>Rest days.</strong> One missed day in {{ STREAK_REST_DAYS }} is
        a rest: it adds nothing to the streak and does not break it. Miss a
        second one and a new streak begins with your next answer. Your longest
        is kept.
      </li>
      <li>
        <strong>Points and rank.</strong> A right answer earns
        {{ ANSWER_POINTS.knew }} points and a miss {{ ANSWER_POINTS.missed }}.
        Points only go down when you undo an answer. They raise your rank: the
        second takes {{ RANK_POINTS }} points, and each one after takes
        {{ RANK_POINTS }} more than the one before. A rank shows how much you
        have practised, not your JLPT level.
      </li>
      <li>
        <strong>Stamps</strong> mark milestones: your longest streak, the
        answers you have given, and the words, kanji and kana you know well.
      </li>
    </ul>
    <p>
      All of it is counted from the answers you have saved, so nothing more is
      kept.
    </p>

    <h3 id="progress">Progress</h3>
    <p>
      The person button in the header (on a phone, “Your progress” in the menu)
      shows what is left today and how far you have come. It counts again when
      you come back to it. Its views ({{ progressViews }}) are links (<code>{{
        progressKanjiPath
      }}</code
      >).
    </p>
    <ul>
      <li>
        <strong>“{{ progressView.all }}”</strong> opens with what is left today,
        due and new, or when the next card is due. Under it are your
        <a href="#streak">streak</a>, your last {{ PROGRESS_RECENT_DAYS }} days
        beside the {{ PROGRESS_RECENT_DAYS }} before them, and a panel each for
        words, kanji and kana. Below those are the reviews due in the next
        {{ PROGRESS_AHEAD_DAYS }} days, the words you miss most and your stamps.
        Each word you miss shows how well you know it now. “Your path” shows the
        levels, easiest first, and marks the one new words come from.
      </li>
      <li>
        <strong>“{{ progressView.words }}”</strong> has your totals, how many
        words are at each stage, each level's share, and a chart of the answers
        of the last {{ PROGRESS_DAYS }} days. Point at a day, tap it or use the
        arrow keys to read it; “Show the numbers” has them as a table.
      </li>
      <li>
        <strong
          >“{{ progressView.kanji }}” and “{{ progressView.kana }}”</strong
        >
        open with their own reviews: what is left today, how many cards you have
        started and know well, the last {{ PROGRESS_DAYS }} days and those you
        miss most. Below are the kanji and kana seen in the words you have
        started, the kanji by school grade too, and the kana not seen yet.
      </li>
    </ul>
    <p>
      In every view a bar is pale for what you have seen and solid for what you
      know well, and the name of a level or grade opens its flashcards. These
      counts come from the reviews alone. The free flashcards have their own
      part, “Flashcard practice”: how many different cards you answered, how
      many you knew the last time, and those you missed.
    </p>

    <h3 id="practice">Answers on the free flashcards</h3>
    <p>
      Once you are signed in, the “Words”, “Kanji” and “Kana” cards save your
      answers too, and the line under the deck says so. A question whose answer
      you had shown is a miss. After a card that is only turned, pick
      {{ gradesText }}, or “Next” to leave it out. They count towards your
      streak, goal and points, and never change when a card is due. A miss moves
      the card up in your next <a href="#revision">revision</a>. An answer that
      could not be sent waits in the tab, with “Try again”, and counts for the
      day you gave it.
    </p>

    <h2 id="kana">Learn the kana</h2>
    <p>
      The kana guide (<code>/kana</code>) sets each hiragana beside its
      katakana, with a way to remember its shape. One tap opens its stroke order
      (from KanjiVG). Example words show their pitch accent. A chart at the top
      jumps to each sound; on a phone each row folds behind a button, and a
      sound picked in the chart opens its row. “Kana” on the Learn page (<code
        >{{ kanaPath }}</code
      >) deals the same kana as flashcards: hiragana, katakana (<code
        >{{ kanaPath }}&amp;script=katakana</code
      >) or both, with the kana or its sound face up. They work as the word
      cards do.
    </p>

    <h2 id="kanji">Learn the kanji</h2>
    <p>
      “Kanji” on the Learn page (<code>{{ kanjiCardsPath }}</code
      >) deals the kanji as flashcards by school grade. Each primary grade is a
      deck of its own (<code>{{ kanjiCardsPath }}&amp;grade=1</code>). Either
      the character or its KANJIDIC2 meanings can face up. Those cards are
      turned, not answered from choices, and otherwise work as the word cards
      do. Two more ways to ask help you tell similar kanji apart:
    </p>
    <ul>
      <li>
        <strong>“{{ kanjiMode.alike }}”</strong> shows the meanings and asks
        which kanji it is. The wrong choices are the kanji that share the most
        shapes with it. A shape that few kanji have counts for more.
      </li>
      <li>
        <strong>“{{ kanjiMode.shape }}”</strong> shows a shape and asks which
        kanji contains it. It deals only the kanji with a shape that looks the
        same inside them as alone. These answers are not saved, since you can
        see a shape in a kanji you do not know.
      </li>
    </ul>
    <p>
      The shapes are those KRADFILE lists. After a wrong pick the card says what
      that kanji means.
    </p>
    <p>
      A kanji page gives KANJIDIC2's on'yomi and kun'yomi, then every word so
      far written with it. A “Hide the readings” switch under “Test yourself”
      hides the readings and their tags, so you can say them first. It resets
      with the next kanji.
    </p>
    <p>
      The tag {{ KANJI_TERMS.onyomi.label }} or
      {{ KANJI_TERMS.kunyomi.label }} says which kind of reading a word uses. It
      is shown only where one of the word's parts is this kanji, read in one of
      the ways the page lists. The terms are explained under
      <NuxtLink to="/docs/reading#kanji">Kanji readings</NuxtLink>.
    </p>
    <p>
      The kanji index lists the kanji by how often they turn up in the words.
      “School grade” (<code>/kanji?by=grade</code>) lists them by the grade
      KANJIDIC2 gives them, in teaching order. It goes from “{{ gradeFirst }}”
      through “{{ gradeSecondary }}” and “{{ gradeNames }}”, to the kanji with
      “{{ KANJI_UNGRADED_LABEL }}”. A box at the top finds a kanji as you type:
      the kanji, a word written with it, or a school grade, but not a meaning.
      The parts index has the same box, which also takes a reading in kana or
      romaji. What you typed is in the address (<code>?q=</code>). Longer lists
      fold behind “Show all”.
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
import { quickPath, revisePath, todayPath } from "../../utils/seo";
import { JLPT_ITEMS_URL, RESEARCH } from "~~/shared/sources";
import { JLPT_LEVELS, JLPT_VOCABULARY_ITEMS } from "~~/shared/jlpt";
import { andList } from "~~/shared/count";
import {
  ANSWER_POINTS,
  CARD_READINGS,
  DAILY_GOAL,
  LEARN_SET_SIZE,
  PROGRESS_AHEAD_DAYS,
  PROGRESS_DAYS,
  PROGRESS_RECENT_DAYS,
  RANK_POINTS,
  REVIEW_GROWING_DAYS,
  REVIEW_KANJI_WORDS,
  REVIEW_KNOWN_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_PACE,
  REVIEW_PACE_LEAST_ANSWERS,
  REVIEW_RECALL_ANSWERS,
  REVIEW_RECALL_GOAL,
  REVIEW_RECALL_PACE,
  REVIEW_RETRY_GAP,
  REVIEW_QUICK_LIMIT,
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
import {
  CARD_STYLES,
  KANA_WAYS,
  KANJI_MODES,
  KANJI_WAYS,
  LEARN_MODES,
  MIXED,
  WORD_WAYS,
} from "../../utils/learn";
import { STAGE_LABELS } from "../../utils/progress";

const newPerDay = andList(
  CARD_DECKS.map((d) => `${REVIEW_NEW_PER_DAY[d]} new ${cardNoun(d, 2)}`),
);
const recallMost = Math.round(100 * (REVIEW_RECALL_PACE.most - 1));
const recallLeast = Math.round(100 * (1 - REVIEW_RECALL_PACE.least));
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
const kanjiMode = Object.fromEntries(
  KANJI_MODES.map((m) => [m.id, m.label]),
) as Record<(typeof KANJI_MODES)[number]["id"], string>;
const waysText = (ways: readonly { id: string; label: string }[]) =>
  andList(ways.filter((w) => w !== MIXED).map((w) => `“${w.label}”`));
const wayLabels = <W extends string>(
  ways: readonly { id: W; label: string }[],
) => Object.fromEntries(ways.map((w) => [w.id, w.label])) as Record<W, string>;
const wordWays = waysText(WORD_WAYS);
const kanjiWays = waysText(KANJI_WAYS);
const kanaWays = waysText(KANA_WAYS);
const wordWay = wayLabels(WORD_WAYS);
const kanjiWay = wayLabels(KANJI_WAYS);
const kanaWay = wayLabels(KANA_WAYS);
const modesText = andList(LEARN_MODES.map((m) => `“${m.label}”`));
const gradeFirst = kanjiGradeLabel(1);
const gradeSecondary = kanjiGradeLabel(8);
const gradeNames = kanjiGradeLabel(9);
</script>
