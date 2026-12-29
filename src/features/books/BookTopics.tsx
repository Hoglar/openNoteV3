import { Link } from 'react-router';
import { useMutation, useResource } from '../../shared/api';

type Topic = { id: string; title: string };

export function BookTopics({ bookId }: { bookId: string }) {
  const path = `/api/map/books/${bookId}/`;
  const topics = useResource<Topic[]>(path);
  const { busy, error, run, send } = useMutation();
  const items = topics.data ?? [];
  if (topics.error) return <button onClick={topics.reload}>Retry loading map links</button>;
  if (!items.length) return null;

  function unlink(topic?: string) {
    if (!topic && !window.confirm('Remove this book from all topics on your map? Your shelf and notes will stay.')) return;
    void run(async () => {
      await send(topic ? `/api/map/${topic}/books/${bookId}/` : path, 'DELETE');
      topics.replaceData(topic ? items.filter(item => item.id !== topic) : []);
    });
  }

  return <section className="book-section">
    <div className="toolbar"><h2>On my map</h2>
      <button disabled={busy} onClick={() => unlink()}>Remove from map</button>
    </div>
    {items.map(topic => <div className="library-item" key={topic.id}>
      <Link className="text-link" to={'/easy-work/stars/' + topic.id}>{topic.title}</Link>
      {items.length > 1 && <button disabled={busy} onClick={() => unlink(topic.id)}
        aria-label={'Unlink ' + topic.title}>Unlink</button>}
    </div>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}
