'use client';
import { useEffect, useState } from 'react';
import Writer from '@/components/note/Writer';
export default function Write() {
  const [to, setTo] = useState(null);
  useEffect(() => { setTo((new URLSearchParams(location.search).get('to') || '').slice(0, 8)); }, []);
  return to === null ? <main className="note" /> : <Writer to={to} />;
}
