// Removes what a component test rendered. Does nothing for tests without a DOM.
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);
