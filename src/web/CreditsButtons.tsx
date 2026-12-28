import { Checkmark, Copy } from '@carbon/icons-react';
import { Button, Modal, Stack, TextArea } from '@carbon/react';
import { useState } from 'react';
import { credits, IS_REPOSITORY_PUBLIC, shortCredits } from '../scene/credits.ts';
import type { VideoProject } from '../scene/project.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const OPEN_ID = 'open-credits';
const MAIN_ID = 'credits-main';

/** The sources of the video require these credits, so copying them is always one click away. */
export function CreditsButtons({ project }: { project: VideoProject }) {
  const [isOpen, setIsOpen] = useState(false);
  const focusAfterRender = useFocusAfterRender();
  // The short ones link to a page that viewers cannot open yet.
  const main = IS_REPOSITORY_PUBLIC ? shortCredits(project) : credits(project);
  const { result, copy } = useCopy(main);
  return (
    <>
      <Button kind="tertiary" size="md" onClick={copy}>
        Copy credits
      </Button>
      <Button id={OPEN_ID} kind="ghost" size="md" onClick={() => setIsOpen(true)}>
        See credits
      </Button>
      <p role="status" className="helper-text video-output__copied">
        {result &&
          (result.hasWorked ? 'Credits copied.' : 'Not copied: open “See credits”, select the text and copy it.')}
      </p>
      {isOpen && (
        <Modal
          open
          passiveModal
          size="md"
          modalHeading="Credits"
          selectorPrimaryFocus={`#${MAIN_ID}`}
          onRequestClose={() => {
            setIsOpen(false);
            focusAfterRender(OPEN_ID);
          }}
        >
          <AllCredits main={main} project={project} />
        </Modal>
      )}
    </>
  );
}

function AllCredits({ main, project }: { main: string; project: VideoProject }) {
  return (
    <Stack gap={6}>
      <CreditsText
        id={MAIN_ID}
        label="Credits to paste in the video description"
        help="The sources of the map and the route require them wherever you publish the video."
        button={IS_REPOSITORY_PUBLIC ? 'Copy credits' : 'Copy full credits'}
        text={main}
      />
      {IS_REPOSITORY_PUBLIC ? (
        <CreditsText
          id="credits-full"
          label="Full credits"
          help="Everything in one text, for a description without a link to the page of credits."
          button="Copy full credits"
          text={credits(project)}
        />
      ) : (
        <CreditsText
          id="credits-short"
          label="Short credits, for later"
          help="Do not use them yet. They link to a page with the full credits, which viewers cannot open until Voyage Eye is public."
          button="Copy short credits"
          text={shortCredits(project)}
        />
      )}
    </Stack>
  );
}

interface CreditsTextProps {
  id: string;
  label: string;
  help: string;
  button: string;
  text: string;
}

function CreditsText({ id, label, help, button, text }: CreditsTextProps) {
  const { result, copy } = useCopy(text);
  return (
    <Stack gap={4}>
      <TextArea id={id} labelText={label} helperText={help} value={text} rows={6} readOnly />
      <Button kind="tertiary" size="md" renderIcon={result?.hasWorked ? Checkmark : Copy} onClick={copy}>
        {button}
      </Button>
      <p role="status" className="helper-text">
        {result && (result.hasWorked ? 'Copied.' : 'Not copied: select the text above and copy it.')}
      </p>
    </Stack>
  );
}

function useCopy(text: string) {
  const [copied, setCopied] = useState<{ text: string; hasWorked: boolean } | null>(null);

  async function copy() {
    const hasWorked = await navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
    setCopied({ text, hasWorked });
  }

  // Another text has not been copied yet.
  return { result: copied?.text === text ? copied : null, copy };
}
