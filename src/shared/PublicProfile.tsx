import { useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { type Author, useResource } from './api';
import { useContentText } from './contentLanguage';
import { Feedback } from './Content';
import { PlaceholderPage } from './PlaceholderPage';
import { appPath, contentId, profilePath, type PublicApp } from './profile';

export function PublicProfile<T extends Author = Author>({ children, detail, overview }: {
  children: (author: T, replace: (value: T) => void) => ReactNode;
  detail?: ReactNode;
  overview?: boolean;
}) {
  const { username, id, profileId } = useParams();
  const isDetail = !!detail && !!id && contentId.test(id);
  const params = new URLSearchParams(profileId ? { id: profileId } : { name: username ?? id! });
  if (overview) params.set('overview', '1');
  const resource = useResource<T>(isDetail ? null : '/api/profiles/?' + params);
  const copy = useContentText();
  if (isDetail) return detail;
  if (resource.error === copy.missing) return <PlaceholderPage eyebrow="404" title="Siden finnes ikke">
    <Link className="primary-button" to="/">Til startsiden</Link>
  </PlaceholderPage>;
  return resource.data ? children(resource.data, resource.replaceData) : <Feedback resource={resource} />;
}

export function ProfileNav({ author, current }: { author: Author; current?: PublicApp }) {
  const tabs = [['notes', 'Notes'], ['easy-work', 'Easy Work'], ['books', 'Books']] as const;
  return <nav className="profile-tabs" aria-label="Public profile">
    <Link aria-current={!current ? 'page' : undefined} to={profilePath(author)}>{current ? author.displayName : 'Profile'}</Link>
    {tabs.map(([app, title]) => <Link key={app} aria-current={app === current ? 'page' : undefined}
      to={appPath(author, app)}>{title}</Link>)}
  </nav>;
}

export function ShareLink() {
  const { pathname, search } = useLocation();
  const url = window.location.origin + pathname + search;
  const [copied, setCopied] = useState('');
  const [manual, setManual] = useState('');
  return <div className="share-profile">
    <button type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setCopied(url); setManual(''); }
      catch { setManual(url); setCopied(''); }
    }}>Copy link</button>
    <span role="status">{copied === url && 'Copied'}</span>
    {manual === url && <input aria-label="Share link" readOnly value={url} onFocus={e => e.target.select()} />}
  </div>;
}
