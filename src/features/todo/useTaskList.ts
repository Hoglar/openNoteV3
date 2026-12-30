import { useState } from 'react';
import { useMutation, useResource, type Page } from '../../shared/api';

export type Subtask = { id: number; title: string; checked: boolean };
export type SubtaskChange =
  | { method: 'POST'; patch: { title: string } }
  | { method: 'PATCH'; id: number; patch: { title: string } | { checked: boolean } }
  | { method: 'DELETE'; id: number };

type Task = { id: string; title: string; checked: boolean; completed: boolean; subtasks: Subtask[] };
type Status = 'open' | 'completed';
const pageSize = 20;
const endpoint = '/api/todos/';

export function useTaskList() {
  const [status, setStatus] = useState<Status>('open');
  const [page, setPage] = useState(1);
  const list = useResource<Page<Task>>(`${endpoint}?status=${status}&page=${page}`);
  const { busy, error, run, send } = useMutation();
  const data = list.data;
  const offset = (page - 1) * pageSize;
  const selected = data?.results.filter(task => task.checked).map(task => task.id) ?? [];

  function show(next: Status) {
    if (next === status && page === 1) list.reload();
    setStatus(next);
    setPage(1);
  }

  function refreshAfterRemoval(count: number) {
    if (page > 1 && count === data?.results.length) setPage(page - 1);
    else list.reload();
  }

  function replaceTask(task: Task) {
    if (data) list.replaceData({ ...data, results: data.results.map(row => row.id === task.id ? task : row) });
  }

  function add(title: string, done: () => void) {
    return run(async () => {
      await send(endpoint, 'POST', { title });
      show('open');
      done();
    });
  }

  function rename(task: Task, title: string, done: () => void) {
    return run(async () => {
      await send(endpoint + task.id + '/', 'PATCH', { title });
      done();
      list.reload();
    });
  }

  function remove(task: Task) {
    return run(async () => {
      await send(endpoint + task.id + '/', 'DELETE');
      refreshAfterRemoval(1);
    });
  }

  function check(task: Task, checked: boolean) {
    return run(async () => {
      const path = endpoint + task.id + '/';
      if (status === 'completed') {
        await send(path, 'PATCH', { checked });
        refreshAfterRemoval(1);
        return;
      }
      // Show the check immediately. The list is locked until this request settles.
      replaceTask({ ...task, checked });
      try {
        await send(path, 'PATCH', { checked });
      } catch (cause) {
        replaceTask(task);
        throw cause;
      }
    });
  }

  function moveChecked() {
    return run(async () => {
      await send(endpoint + 'complete/', 'POST', { ids: selected });
      refreshAfterRemoval(selected.length);
    });
  }

  function move(task: Task, from: number, priority: number) {
    if (!data || busy || priority === offset + from + 1) return;
    return run(async () => {
      await send(endpoint + task.id + '/move/', 'POST', { priority });
      const destination = Math.ceil(priority / pageSize);
      if (destination !== page) {
        setPage(destination);
      } else {
        const results = [...data.results];
        results.splice(from, 1);
        results.splice(priority - offset - 1, 0, task);
        list.replaceData({ ...data, results });
      }
    });
  }

  function updateSubtask(task: Task, change: SubtaskChange, done?: () => void) {
    return run(async () => {
      const path = endpoint + task.id + '/subtasks/' + ('id' in change ? change.id + '/' : '');
      replaceTask(await send<Task>(path, change.method, 'patch' in change ? change.patch : undefined));
      done?.();
    });
  }

  return { list, busy, error, status, page, setPage, offset, selectedCount: selected.length,
    show, add, rename, remove, check, move, moveChecked, updateSubtask };
}
