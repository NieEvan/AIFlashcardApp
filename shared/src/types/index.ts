// ── Core Data Models ──────────────────────────────────────────

export interface Notebook {
  id: string;
  name: string;
  description: string;
  icon: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Topic {
  id: string;
  notebook_id: string | null;
  parent_id: string | null;
  path: string;
  name: string;
  description: string;
  icon: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TopicTree extends Topic {
  children: TopicTree[];
}

export interface Concept {
  id: string;
  topic_id: string;
  name: string;
  definition: string;
  content: string;
  source_session_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConceptRelationship {
  id: string;
  source_concept_id: string;
  target_concept_id: string;
  relationship_type: RelationshipType;
  description: string;
}

export type RelationshipType =
  | "prerequisite_of"
  | "builds_on"
  | "contrasts_with"
  | "example_of"
  | "related_to";

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  is_key_point?: boolean;
}

export interface LearningSession {
  id: string;
  topic_id: string;
  title: string;
  messages: Message[];
  status: "active" | "completed" | "archived";
  created_at: string;
  updated_at: string;
}

export interface StructuredCard {
  concepts: Array<{ name: string; definition: string }>;
  relationships: Array<{
    source: string;
    target: string;
    type: RelationshipType;
    description: string;
  }>;
  summary: string;
}

export interface MCQOption {
  label: string;
  text: string;
  is_correct: boolean;
}

export interface Flashcard {
  id: string;
  concept_id: string | null;
  topic_id: string;
  card_type: "basic" | "mcq" | "free_text" | "definition";
  front: string;
  back: string;
  options: MCQOption[] | null;
  correct_answer: string | null;
  explanation: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface ReviewItem {
  id: string;
  flashcard_id: string;
  topic_id: string;
  next_review_at: string;
  total_reviews: number;
  total_lapses: number;
  is_suspended: boolean;
  flashcard?: Flashcard;
}

export interface ReviewSession {
  id: string;
  started_at: string;
  completed_at: string | null;
  total_items: number;
  correct_count: number;
  average_rating: number;
  status: "in_progress" | "completed" | "abandoned";
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SourceDocument {
  id: string;
  filename: string;
  file_path: string;
  topic_id: string | null;
  status: "pending" | "processing" | "processed" | "failed";
  contributed_page_paths: string[];
  created_at: string;
  processed_at: string | null;
}

// ── Sync Types ────────────────────────────────────────────────

export interface SyncStatus {
  lastPush: string | null;
  lastPull: string | null;
  pendingChanges: number;
  inProgress: boolean;
  error: string | null;
}

export interface SyncRecord {
  table: string;
  localId: string;
  data: Record<string, unknown>;
  version: number;
  modifiedAt: string;
  isDeleted: boolean;
}

export interface DeviceInfo {
  deviceId: string;
  deviceName: string;
  lastSyncAt: string | null;
}
