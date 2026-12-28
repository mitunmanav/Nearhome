/** Database shape. Keep in step with supabase/migrations. */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type MemberRole = "parent" | "child" | "grandparent";
export type StoryStatus = "uploading" | "uploaded" | "transcribing" | "transcribed" | "ready" | "failed";

/** What costs money. Each has a branch in private.reserve_usage. */
export type Product = "story" | "check" | "drawing" | "recipe" | "setup";

type FamilyRow = { id: string; name: string; owner_id: string; created_at: string };

type MemberRow = {
  id: string;
  family_id: string;
  user_id: string | null;
  role: MemberRole;
  display_name: string;
  called_as: string | null;
  language: string;
  /** No call buttons and no "Ask Nani" for this grandparent. Only a parent sets it. */
  calls_off: boolean;
  created_at: string;
};

/** For a normal phone call. Only parents and children of the family can read it. */
type ElderPhoneRow = {
  member_id: string;
  family_id: string;
  number: string;
  added_at: string;
  /** When this phone said yes to Asha, and to calls that are recorded. Nobody can write either by hand. */
  agreed_at: string | null;
  recorded_at: string | null;
};

/** The family's own phone, for calls that Asha connects. Only parents can read it. */
type FamilyPhoneRow = { family_id: string; number: string; added_at: string; agreed_at: string | null };

export type ConsentKind = "recording" | "child_voice" | "child_drawing" | "connected_calls";

type InviteRow = {
  id: string;
  family_id: string;
  member_id: string;
  expires_at: string;
  opened_at: string | null;
  cancelled_at: string | null;
  created_at: string;
};

type StoryRow = {
  id: string;
  family_id: string;
  teller_id: string;
  kind: "story" | "recipe";
  status: StoryStatus;
  language: string;
  title: string | null;
  /** A story has a recording, a recipe has a photo. Never both. */
  audio_path: string | null;
  audio_type: string | null;
  photo_path: string | null;
  photo_width: number | null;
  photo_height: number | null;
  /** The child's copy. It ends at the stop point. */
  kid_audio_path: string | null;
  duration_seconds: number | null;
  stop_at_seconds: number | null;
  speech_job_id: string | null;
  error_code: string | null;
  busy_until: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
};

/** What was said, word by word. It can hold the ending, so the child can't read it. */
type TranscriptRow = { story_id: string; family_id: string; text: string; words: Json; created_at: string };

type CardRow = {
  id: string;
  story_id: string;
  family_id: string;
  position: number;
  text_original: string;
  text_english: string | null;
  /** Only story cards have a place in a recording. */
  start_seconds: number | null;
  end_seconds: number | null;
  /** Only recipe cards. */
  part: "ingredients" | "step" | null;
  /** Pieces of a recipe that were hard to read. Empty once a grown-up has looked at the paper. */
  unclear: string[];
  /** When the grandparent said that the computer heard this wrong. Only story cards. */
  marked_at: string | null;
};

type WordRow = {
  id: string;
  story_id: string;
  family_id: string;
  position: number;
  word: string;
  romanised: string | null;
  meaning: string;
  start_seconds: number | null;
  end_seconds: number | null;
};

/**
 * "And then?" for one story. What it says is a fixed sentence, or the child's own voice in a file
 * that may be missing, if sending stopped halfway. No words are kept.
 */
type QuestionRow = {
  id: string;
  family_id: string;
  story_id: string;
  asker_id: string;
  asked_at: string;
  heard_at: string | null;
  voice_path: string | null;
  voice_seconds: number | null;
};

/** One picture in the family book. Its file can be missing, if sending stopped halfway. */
type DrawingRow = {
  id: string;
  family_id: string;
  story_id: string;
  saver_id: string | null;
  file_path: string;
  width: number;
  height: number;
  created_at: string;
};

/** A guess about a story, for parents only. It counts only for the stop point it was made for. */
type StoryCheckRow = { story_id: string; family_id: string; stop_at_seconds: number; ending_told: boolean; may_not_suit: boolean; checked_at: string };

/** What a computer saw in a drawing, in the teller's language. The child can't read it. */
type DrawingWordsRow = { drawing_id: string; family_id: string; language: string; text: string; created_at: string };

/**
 * "For grown-ups": up to 20 seconds of a grandparent's voice for the parents, that stops before the
 * best part. Only parents and its teller can read it. Its file can be missing, if sending stopped halfway.
 */
type TeaserRow = {
  id: string;
  family_id: string;
  teller_id: string;
  audio_path: string;
  audio_type: string;
  duration_seconds: number;
  sent_at: string;
  /** When a parent heard it to the end. */
  heard_at: string | null;
};

/** A parent's promise to call a grandparent at one moment. Each phone shows it in its own time zone. */
type CallPlanRow = {
  id: string;
  family_id: string;
  elder_id: string;
  caller_id: string;
  call_at: string;
  teaser_id: string | null;
  made_at: string;
  cancelled_at: string | null;
};

export type DayPart = "morning" | "afternoon" | "evening";

/** When a grandparent is usually free, in their own time zone. Empty means any part of the day. */
type GoodTimesRow = { member_id: string; family_id: string; parts: DayPart[]; time_zone: string };

type ConsentRow = {
  id: string;
  family_id: string;
  member_id: string;
  kind: ConsentKind;
  given_by: string | null;
  given_at: string;
  withdrawn_at: string | null;
};

type Link<Name extends string, Column extends string, Target extends string> = {
  foreignKeyName: Name;
  columns: [Column, "family_id"];
  isOneToOne: false;
  referencedRelation: Target;
  referencedColumns: ["id", "family_id"];
};

type OneLink<Name extends string, Column extends string, Target extends string> = Omit<Link<Name, Column, Target>, "isOneToOne"> & { isOneToOne: true };

type Table<Row, Required extends keyof Row, Links extends unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Row>;
  Update: Partial<Row>;
  Relationships: Links;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.2" };
  public: {
    Tables: {
      families: Table<FamilyRow, "name" | "owner_id">;
      members: Table<MemberRow, "family_id" | "role" | "display_name">;
      elder_phones: Table<ElderPhoneRow, "member_id" | "family_id" | "number", [OneLink<"elder_phones_member_id_family_id_fkey", "member_id", "members">]>;
      family_phones: Table<FamilyPhoneRow, "family_id" | "number", [OneLink<"family_phones_family_id_fkey", "family_id", "families">]>;
      invites: Table<InviteRow, "family_id" | "member_id", [Link<"invites_member_id_family_id_fkey", "member_id", "members">]>;
      stories: Table<
        StoryRow,
        "id" | "family_id" | "teller_id" | "language",
        [Link<"stories_teller_id_family_id_fkey", "teller_id", "members">]
      >;
      story_transcripts: Table<
        TranscriptRow,
        "story_id" | "family_id" | "text" | "words",
        [Link<"story_transcripts_story_id_family_id_fkey", "story_id", "stories">]
      >;
      cards: Table<CardRow, "story_id" | "family_id", [Link<"cards_story_id_family_id_fkey", "story_id", "stories">]>;
      words: Table<WordRow, "story_id" | "family_id", [Link<"words_story_id_family_id_fkey", "story_id", "stories">]>;
      questions: Table<
        QuestionRow,
        "family_id" | "story_id" | "asker_id",
        [Link<"questions_story_id_family_id_fkey", "story_id", "stories">, Link<"questions_asker_id_family_id_fkey", "asker_id", "members">]
      >;
      drawings: Table<
        DrawingRow,
        "id" | "family_id" | "story_id" | "saver_id" | "file_path" | "width" | "height",
        [Link<"drawings_story_id_family_id_fkey", "story_id", "stories">, Link<"drawings_saver_id_family_id_fkey", "saver_id", "members">]
      >;
      story_checks: Table<
        StoryCheckRow,
        "story_id" | "family_id" | "stop_at_seconds" | "ending_told" | "may_not_suit",
        [OneLink<"story_checks_story_id_family_id_fkey", "story_id", "stories">]
      >;
      drawing_words: Table<
        DrawingWordsRow,
        "drawing_id" | "family_id" | "language" | "text",
        [OneLink<"drawing_words_drawing_id_family_id_fkey", "drawing_id", "drawings">]
      >;
      consents: Table<ConsentRow, "family_id" | "member_id" | "kind", [Link<"consents_member_id_family_id_fkey", "member_id", "members">]>;
      teasers: Table<
        TeaserRow,
        "id" | "family_id" | "teller_id" | "audio_path" | "audio_type" | "duration_seconds",
        [Link<"teasers_teller_id_family_id_fkey", "teller_id", "members">]
      >;
      call_plans: Table<
        CallPlanRow,
        "id" | "family_id" | "elder_id" | "caller_id" | "call_at",
        [
          Link<"call_plans_elder_id_family_id_fkey", "elder_id", "members">,
          Link<"call_plans_caller_id_family_id_fkey", "caller_id", "members">,
          Link<"call_plans_teaser_id_family_id_fkey", "teaser_id", "teasers">,
        ]
      >;
      good_times: Table<GoodTimesRow, "member_id" | "family_id", [OneLink<"good_times_member_id_family_id_fkey", "member_id", "members">]>;
    };
    Views: Record<never, never>;
    Functions: {
      create_family: {
        Args: {
          family_name: string;
          parent_name: string;
          child_name: string;
          elder_name: string;
          elder_called_as: string;
          elder_language: string;
        };
        Returns: string;
      };
      create_invite: { Args: { target_member: string }; Returns: string };
      peek_invite: { Args: { token: string }; Returns: Json };
      accept_invite: { Args: { token: string }; Returns: MemberRole };
      add_person: {
        Args: { target_family: string; person_role: Exclude<MemberRole, "parent">; person_name: string; person_called_as: string | null; person_language: string };
        Returns: string;
      };
      cancel_invite: { Args: { target_member: string }; Returns: undefined };
      sign_out_phone: { Args: { target_member: string }; Returns: undefined };
      delete_family: { Args: { target_family: string; typed_name: string }; Returns: undefined };
      claim_story: { Args: { target_story: string; for_seconds?: number }; Returns: StoryRow[] };
      save_story_cards: {
        Args: { target_story: string; story_title: string; stop_at: number; card_rows: Json; word_rows: Json };
        Returns: undefined;
      };
      save_story_card: { Args: { card: string; new_text: string; new_english: string }; Returns: undefined };
      save_story_word: { Args: { target_word: string; new_word: string; new_romanised: string; new_meaning: string }; Returns: undefined };
      mark_card: { Args: { card: string; heard_wrong: boolean }; Returns: undefined };
      set_voice_consent: { Args: { kid: string; agreed: boolean }; Returns: undefined };
      hear_question: { Args: { question: string }; Returns: undefined };
      reserve_usage: { Args: { item: string; product_name: Product }; Returns: undefined };
      reserve_visit: { Args: { product: "try" | "recipe" | "voice" | "questions" | "practice"; visitor: string | null; gate: string | null }; Returns: string };
      phone_start: { Args: { gate: string | null; number: string | null; number_key: string; call: string | null; connect: "off" | "in" | "both" }; Returns: Json };
      phone_answer: { Args: { gate: string | null; number_key: string; call: string; answer: "yes" | "no" | "stop" | "recorded" | "connect"; connect: "off" | "in" | "both" }; Returns: boolean };
      phone_end: { Args: { gate: string | null; call: string; seconds: number | null; state: "talked" | "no_answer" | "failed" }; Returns: undefined };
      save_recipe_cards: { Args: { target_story: string; story_title: string | null; card_rows: Json }; Returns: undefined };
      save_recipe_card: { Args: { card: string; new_text: string }; Returns: undefined };
      save_recipe_english: { Args: { target_story: string; card_rows: Json }; Returns: undefined };
      may_describe: { Args: { target_drawing: string }; Returns: boolean };
      set_connect_consent: { Args: { target_family: string; agreed: boolean }; Returns: undefined };
      set_drawing_consent: { Args: { kid: string; agreed: boolean }; Returns: undefined };
    };
    Enums: { member_role: MemberRole; story_status: StoryStatus };
    CompositeTypes: Record<never, never>;
  };
};

type Tables = Database["public"]["Tables"];
export type Member = Tables["members"]["Row"];
export type Story = Tables["stories"]["Row"];
export type Card = Tables["cards"]["Row"];
export type Word = Tables["words"]["Row"];
export type Teaser = Tables["teasers"]["Row"];
export type CallPlan = Tables["call_plans"]["Row"];
