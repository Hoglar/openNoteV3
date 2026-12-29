export function NoteHeader({ title }: { title: string }) {
  return <header className="page-heading"><h1>{title}</h1></header>;
}

const tones = ['aqua', 'violet', 'gold', 'blue', 'rose', 'mint'];

export function noteAppearance(id: string) {
  const seed = Array.from(id).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 0);
  return { seed, tone: tones[seed % tones.length] };
}
