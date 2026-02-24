<script setup lang="ts">
import { useForm } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { z } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

definePageMeta({ layout: 'auth' });

const auth = useAuthStore();
const loginError = ref<string | null>(null);

const schema = toTypedSchema(
  z.object({
    username: z.string().min(1, 'Username is required'),
    password: z.string().min(1, 'Password is required'),
  }),
);

const { handleSubmit, errors, isSubmitting, defineField } = useForm({
  validationSchema: schema,
});

const [username, usernameAttrs] = defineField('username');
const [password, passwordAttrs] = defineField('password');

const onSubmit = handleSubmit(async (values) => {
  loginError.value = null;
  try {
    await auth.login(values);
    await navigateTo('/dashboard');
  } catch {
    loginError.value = 'Invalid username or password';
  }
});
</script>

<template>
  <Card class="w-full max-w-md" data-testid="login-card">
    <CardHeader class="text-center">
      <CardTitle class="text-2xl">Raven Admin</CardTitle>
      <CardDescription>Sign in to your account</CardDescription>
    </CardHeader>

    <CardContent>
      <form class="space-y-4" @submit.prevent="onSubmit">
        <div
          v-if="loginError"
          data-testid="login-error"
          class="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {{ loginError }}
        </div>

        <div class="space-y-2">
          <Label for="username">Username</Label>
          <Input
            id="username"
            v-model="username"
            v-bind="usernameAttrs"
            data-testid="username-input"
            placeholder="Enter your username"
            autocomplete="username"
          />
          <p v-if="errors.username" class="text-sm text-destructive">{{ errors.username }}</p>
        </div>

        <div class="space-y-2">
          <Label for="password">Password</Label>
          <Input
            id="password"
            v-model="password"
            v-bind="passwordAttrs"
            type="password"
            data-testid="password-input"
            placeholder="Enter your password"
            autocomplete="current-password"
          />
          <p v-if="errors.password" class="text-sm text-destructive">{{ errors.password }}</p>
        </div>

        <Button
          type="submit"
          class="w-full"
          :disabled="isSubmitting"
          data-testid="login-submit"
        >
          {{ isSubmitting ? 'Signing in...' : 'Sign in' }}
        </Button>
      </form>
    </CardContent>
  </Card>
</template>
