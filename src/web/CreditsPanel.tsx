import { Checkmark, Copy } from '@carbon/icons-react';
import { Button, Stack, TextArea } from '@carbon/react';
import { useState } from 'react';
import { credits, IS_REPOSITORY_PUBLIC, shortCredits } from '../scene/credits.ts';
import type { VideoProject } from '../scene/project.ts';

/** The sources of the video require these credits, so they are always on the page. */
export function CreditsPanel({ project }: { project: VideoProject }) {
  const main = {
    label: 'Credits to paste in the video description',
    help: 'The sources of the map and the route require them wherever you publish the video.',
  };
  if (IS_REPOSITORY_PUBLIC) {
    return (
      <Stack gap={7}>
        <CreditsText id="credits-short" {...main} button="Copy credits" text={shortCredits(project)} rows={6} />
        <CreditsText
          id="credits-full"
          label="Full credits"
          help="Everything in one text, for a description without a link to the page of credits."
          button="Copy full credits"
          text={credits(project)}
          rows={8}
        />
      </Stack>
    );
  }
  return (
    <Stack gap={7}>
      <CreditsText id="credits-full" {...main} button="Copy credits" text={credits(project)} rows={8} />
      <CreditsText
        id="credits-short"
        label="Short credits, for later"
        help="Do not use them yet. They link to a page with the full credits, which viewers cannot open until Voyage Eye is public."
        button="Copy short credits"
        text={shortCredits(project)}
        rows={6}
      />
    </Stack>
  );
}

interface CreditsTextProps {
  id: string;
  label: string;
  help: string;
  button: string;
  text: string;
  rows: number;
}

function CreditsText({ id, label, help, button, text, rows }: CreditsTextProps) {
  const [copied, setCopied] = useState<{ text: string; hasWorked: boolean } | null>(null);
  // Another text has not been copied yet.
  const result = copied?.text === text ? copied : null;

  async function copy() {
    const hasWorked = await navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
    setCopied({ text, hasWorked });
  }

  return (
    <Stack gap={5}>
      <TextArea id={id} labelText={label} helperText={help} value={text} rows={rows} readOnly />
      <Button kind="tertiary" size="md" renderIcon={result?.hasWorked ? Checkmark : Copy} onClick={copy}>
        {button}
      </Button>
      <p role="status" className="helper-text">
        {result && (result.hasWorked ? 'Copied.' : 'Not copied: select the text above and copy it.')}
      </p>
    </Stack>
  );
}
