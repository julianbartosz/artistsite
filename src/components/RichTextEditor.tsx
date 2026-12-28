'use client';

import React from 'react';
import dynamic from 'next/dynamic';

export type RichTextMergeField = { token: string; label: string };

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  /** Personalization tokens offered in an "Insert field" toolbar menu. */
  mergeFields?: RichTextMergeField[];
}

const RichTextEditorClient = dynamic<RichTextEditorProps>(
  () => import('./RichTextEditorInner'),
  {
    ssr: false,
    loading: () => <div className="min-h-64 rounded-md border border-gray-300 bg-gray-50" aria-hidden="true" />,
  },
);

export function RichTextEditor(props: RichTextEditorProps) {
  return <RichTextEditorClient {...props} />;
}

export default RichTextEditor;
