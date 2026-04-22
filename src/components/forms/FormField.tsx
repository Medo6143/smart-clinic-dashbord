import { useFormContext, Controller, FieldValues, Path } from 'react-hook-form';
import { Input } from '@/components/ui/Input';
import { TextArea } from '@/components/ui/TextArea';
import { Dropdown, type Option } from '@/components/ui/Dropdown';
import { DatePicker } from '@/components/ui/DatePicker';

interface BaseFieldProps<T extends FieldValues> {
  name: Path<T>;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  helperText?: string;
  className?: string;
}

interface InputFieldProps<T extends FieldValues> extends BaseFieldProps<T> {
  type?: 'text' | 'email' | 'tel' | 'number' | 'password';
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function InputField<T extends FieldValues>({
  name,
  label,
  required,
  disabled,
  placeholder,
  helperText,
  type = 'text',
  leftIcon,
  rightIcon,
  className,
}: InputFieldProps<T>) {
  const { register, formState: { errors } } = useFormContext<T>();
  const error = errors[name]?.message as string | undefined;

  return (
    <Input
      {...register(name, { valueAsNumber: type === 'number' })}
      type={type}
      label={label}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      leftIcon={leftIcon}
      rightIcon={rightIcon}
      className={className}
    />
  );
}

interface TextAreaFieldProps<T extends FieldValues> extends BaseFieldProps<T> {
  rows?: number;
}

export function TextAreaField<T extends FieldValues>({
  name,
  label,
  required,
  disabled,
  placeholder,
  helperText,
  rows,
  className,
}: TextAreaFieldProps<T>) {
  const { register, formState: { errors } } = useFormContext<T>();
  const error = errors[name]?.message as string | undefined;

  return (
    <TextArea
      {...register(name)}
      label={label}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      rows={rows}
      className={className}
    />
  );
}

interface SelectFieldProps<T extends FieldValues> extends BaseFieldProps<T> {
  options: Option[];
}

export function SelectField<T extends FieldValues>({
  name,
  label,
  required,
  placeholder,
  options,
}: SelectFieldProps<T>) {
  const { control, formState: { errors } } = useFormContext<T>();
  const error = errors[name]?.message as string | undefined;

  return (
    <Controller
      name={name}
      control={control}
      rules={required ? { required: true } : undefined}
      render={({ field }) => (
        <Dropdown
          label={label}
          options={options}
          value={field.value ?? ''}
          onChange={field.onChange}
          placeholder={placeholder}
          error={error}
        />
      )}
    />
  );
}

interface DateFieldProps<T extends FieldValues> extends BaseFieldProps<T> {
  type?: 'date' | 'datetime-local' | 'time';
  min?: string;
  max?: string;
}

export function DateField<T extends FieldValues>({
  name,
  label,
  required,
  disabled,
  helperText,
  type = 'date',
  min,
  max,
  className,
}: DateFieldProps<T>) {
  const { register, formState: { errors } } = useFormContext<T>();
  const error = errors[name]?.message as string | undefined;

  return (
    <DatePicker
      {...register(name)}
      type={type}
      label={label}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      min={min}
      max={max}
      className={className}
    />
  );
}
