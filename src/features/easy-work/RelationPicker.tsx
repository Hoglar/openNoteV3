import type { Relation, Sky } from '../../shared/api';

export const relationLabels = {
  related: 'Related to',
  builds_on: 'Builds on',
  foundation_for: 'Foundation for',
};

export function relationFrom(edge: Sky['connections'][number], id: string): Relation {
  if (!edge.relation || edge.relation === 'related') return 'related';
  if (edge.source === id) return edge.relation;
  return edge.relation === 'builds_on' ? 'foundation_for' : 'builds_on';
}

export function RelationPicker({ label, value, change, disabled }: {
  label: string; value: Relation; change: (value: Relation) => void; disabled: boolean;
}) {
  return <select aria-label={label} value={value} disabled={disabled}
    onChange={e => change(e.target.value as Relation)}>
    {Object.entries(relationLabels).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
  </select>;
}
