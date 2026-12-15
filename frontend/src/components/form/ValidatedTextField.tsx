import React from 'react';
import { TextField, type TextFieldProps } from '@mui/material';
import { useFormContext, Controller } from 'react-hook-form';

export type ValidatedTextFieldProps = TextFieldProps & {
  name: string;
};

export const ValidatedTextField: React.FC<ValidatedTextFieldProps> = ({ name, ...props }) => {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <TextField
          {...field}
          {...props}
          error={!!error}
          helperText={error?.message || props.helperText}
        />
      )}
    />
  );
};
