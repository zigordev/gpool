import type {
  FieldValues,
  Path,
  PathValue,
  UseFormRegisterReturn,
  UseFormReturn,
} from 'react-hook-form';

export function registerChoice<Fields extends FieldValues, Name extends Path<Fields>>(
  {
    register,
    getValues,
    setValue,
  }: Pick<UseFormReturn<Fields>, 'register' | 'getValues' | 'setValue'>,
  name: Name
): UseFormRegisterReturn<Name> {
  const { ref, ...field } = register(name);
  return {
    ...field,
    ref: (radio: HTMLInputElement | null) => {
      const isChosen = radio?.checked === true;
      ref(radio);
      if (isChosen && getValues(name) !== radio.value) {
        setValue(name, radio.value as PathValue<Fields, Name>, { shouldDirty: true });
      }
    },
  };
}
