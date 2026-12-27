import { Checkmark, Copy } from '@carbon/icons-react';
import { Button, Stack, TextArea } from '@carbon/react';
import { useState } from 'react';

/** The sources of the video require these credits, so they are always on the page. */
export function CreditsPanel({ text }: { text: string }) {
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
      <TextArea
        id="credits"
        labelText="Credits to paste in the video description"
        helperText="The sources of the map and the route require them wherever you publish the video."
        value={text}
        rows={8}
        readOnly
      />
      <Button kind="tertiary" size="md" renderIcon={result?.hasWorked ? Checkmark : Copy} onClick={copy}>
        Copy credits
      </Button>
      <p role="status" className="helper-text">
        {result && (result.hasWorked ? 'Copied.' : 'Not copied: select the text above and copy it.')}
      </p>
    </Stack>
  );
}
