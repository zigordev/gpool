import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from '../../../../../test/render.tsx';
import { textsIn } from '../../../../../test/texts.ts';
import { PasteList, type PasteListProps } from './paste-list.client.tsx';

interface Reading {
  readonly words: readonly string[];
  readonly problems: readonly string[];
}

const t = textsIn('en');
const read = vi.fn(
  async (text: string): Promise<Reading> => ({ words: text.split(' '), problems: [] })
);
const save = vi.fn(async (_reading: Reading) => {});
const list = page.getByRole('textbox', { name: 'The words' });
const check = page.getByRole('button', { name: t('pasteList.check') });
const saveAll = page.getByRole('button', { name: 'Save 2 words' });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function words(more: Partial<PasteListProps<Reading>> = {}) {
  return (
    <PasteList
      label="The words"
      hint="With a space between them"
      nothing="No word"
      read={read}
      outcomeOf={({ words, problems }) => ({
        problems,
        understood: words.length === 0 ? null : <p>{words.join(' and ')}</p>,
        ready: `${words.length} words are ready`,
        save: `Save ${words.length} words`,
      })}
      save={save}
      refusalOf={(error) => (error === 'taken' ? 'Someone was faster' : undefined)}
      {...more}
    />
  );
}

describe('a list to paste', () => {
  it('asks for a text before it reads one, and says how to write it', async () => {
    await render(words());
    await expect.element(page.getByText('With a space between them')).toBeVisible();

    await userEvent.click(check);

    await expect.element(page.getByText(t('fields.required'))).toBeVisible();
    expect(read).not.toHaveBeenCalled();
  });

  it('shows what was understood, and saves it on the next click, once', async () => {
    await render(words());

    await userEvent.fill(list, 'one two');
    await userEvent.click(check);

    await expect.element(page.getByRole('status')).toHaveTextContent('2 words are ready');
    await expect
      .element(page.getByRole('heading', { name: t('pasteList.understood') }))
      .toBeVisible();
    await expect.element(page.getByText('one and two')).toBeVisible();
    expect(read).toHaveBeenCalledWith('one two');
    expect(save).not.toHaveBeenCalled();

    await userEvent.click(saveAll);

    await expect.element(saveAll).toHaveAttribute('aria-busy', 'true');
    expect(save).toHaveBeenCalledExactlyOnceWith({ words: ['one', 'two'], problems: [] });
  });

  it('names every line that needs a change, and offers no way to save the rest', async () => {
    read.mockResolvedValueOnce({
      words: ['one', 'two'],
      problems: ['Line 1 is odd', 'Line 3 is odd'],
    });
    await render(words());

    await userEvent.fill(list, 'one two');
    await userEvent.click(check);

    const alert = page.getByRole('alert');
    await expect.element(alert.getByText(t('pasteList.problems', { count: 2 }))).toBeVisible();
    expect(
      alert
        .getByRole('listitem')
        .elements()
        .map((item) => item.textContent)
    ).toEqual(['Line 1 is odd', 'Line 3 is odd']);
    await expect.element(page.getByText('one and two')).toBeVisible();
    await expect.element(saveAll).not.toBeInTheDocument();
  });

  it('shows only the problems when nothing was understood', async () => {
    read.mockResolvedValueOnce({ words: [], problems: ['Line 1 is odd'] });
    await render(words());

    await userEvent.fill(list, '?');
    await userEvent.click(check);

    await expect.element(page.getByText('Line 1 is odd')).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: t('pasteList.understood') }))
      .not.toBeInTheDocument();
  });

  it('forgets what it read as soon as the text changes', async () => {
    await render(words());
    await userEvent.fill(list, 'one two');
    await userEvent.click(check);
    await expect.element(page.getByRole('status')).toBeVisible();

    await userEvent.type(list, '!');

    await expect.element(page.getByRole('status')).not.toBeInTheDocument();
    await expect.element(saveAll).not.toBeInTheDocument();
  });

  it('forgets what it read as soon as another field changes', async () => {
    const fields = (onChange: () => void) => (
      <button type="button" onClick={onChange}>
        Another language
      </button>
    );
    await render(words({ fields }));
    await userEvent.fill(list, 'one two');
    await userEvent.click(check);
    await expect.element(saveAll).toBeVisible();

    await userEvent.click(page.getByRole('button', { name: 'Another language' }));

    await expect.element(saveAll).not.toBeInTheDocument();
    await expect.element(list).toHaveValue('one two');
  });

  it('takes 10,000 characters, or what it is told', async () => {
    await render(words());
    await expect.element(list).toHaveAttribute('maxlength', '10000');
    cleanup();

    await render(words({ maxLength: 50_000 }));
    await expect.element(list).toHaveAttribute('maxlength', '50000');
  });

  it('says when the field cut the text off, and keeps what fits', async () => {
    const cut = page.getByText(t('pasteList.cut', { count: 8 }));
    await render(words({ maxLength: 8 }));

    await userEvent.fill(list, 'one two');
    await userEvent.click(check);
    await expect.element(saveAll).toBeVisible();
    await expect.element(cut).not.toBeInTheDocument();

    await userEvent.type(list, ' three');
    await userEvent.click(check);

    await expect.element(cut).toBeVisible();
    await expect.element(saveAll).toBeVisible();
    expect(read).toHaveBeenLastCalledWith('one two');
  });

  it('says when there is nothing left to save', async () => {
    const outcomeOf = () => ({
      problems: [],
      understood: null,
      ready: '',
      save: 'Save nothing',
      done: 'Both words are here already',
    });
    await render(words({ outcomeOf }));

    await userEvent.fill(list, 'one two');
    await userEvent.click(check);

    await expect.element(page.getByRole('status')).toHaveTextContent('Both words are here already');
    await expect
      .element(page.getByRole('button', { name: 'Save nothing' }))
      .not.toBeInTheDocument();
  });

  it('says when the text holds nothing at all', async () => {
    read.mockResolvedValueOnce({ words: [], problems: [] });
    await render(words());

    await userEvent.fill(list, '-');
    await userEvent.click(check);

    await expect.element(page.getByRole('alert')).toHaveTextContent('No word');
  });

  it('says so when the text could not be checked', async () => {
    read.mockRejectedValueOnce(new Error('offline'));
    await render(words());

    await userEvent.fill(list, 'one two');
    await userEvent.click(check);

    await expect.element(page.getByRole('alert')).toHaveTextContent(t('pasteList.failed'));
  });

  it.each([
    ['taken', 'Someone was faster'],
    [new Error('offline'), t('pasteList.saveFailed')],
  ])('says so when it was not saved, and can be tried again: %o', async (error, text) => {
    save.mockRejectedValueOnce(error);
    await render(words());
    await userEvent.fill(list, 'one two');
    await userEvent.click(check);

    await userEvent.click(saveAll);
    await expect.element(page.getByRole('alert')).toHaveTextContent(text);
    await userEvent.click(saveAll);

    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(2);
  });
});
