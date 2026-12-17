export interface RulePassage {
  id: string;
  title: string;
  path: string[];
  text: string;
}

export interface RulesSource {
  search(query: string, opts?: { limit?: number }): Promise<RulePassage[]>;
}
