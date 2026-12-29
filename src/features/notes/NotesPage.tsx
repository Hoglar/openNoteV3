import { Link, Route, Routes } from 'react-router';
import { Markdown } from '../../shared/Markdown';
import { PublicProfile } from '../../shared/PublicProfile';
import { WriteGate } from '../../shared/Content';
import { NoteHeader } from './notePresentation';
import { NoteList } from './NoteList';
import { NoteDetail } from './NoteDetail';
import { EditNote, NoteEditor } from './NoteEditor';
import exampleNote from './example-note.md?raw';
import './notes.css';

export default function NotesPage() {
  return <section className="content-page feature-page notes-page"><Routes>
    <Route index element={<NoteList />} />
    {import.meta.env.DEV && <Route path="example" element={<>
      <Link className="back-link" to="/notes">← Back to notes</Link>
      <NoteHeader title="Why does a shadow change length?" />
      <article className="reading-content"><Markdown text={exampleNote} /></article>
    </>} />}
    <Route path="new" element={<><NoteHeader title="New note" /><WriteGate><NoteEditor /></WriteGate></>} />
    <Route path=":id/edit" element={<EditNote />} />
    <Route path=":id" element={<PublicProfile detail={<NoteDetail />}>{author => <NoteList author={author} />}</PublicProfile>} />
    <Route path="u/:profileId" element={<PublicProfile>{author => <NoteList author={author} />}</PublicProfile>} />
    <Route path="*" element={<p>Page not found. <Link to="/notes">Back to notes</Link></p>} />
  </Routes></section>;
}
