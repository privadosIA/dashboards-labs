import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { ApiClient } from '@lab/api-client';
import { TicketService } from '@lab/server-connection';

import { VIDEOCLIP_OPTIONS, type VideoclipOptions } from './core/options';
import { InMemoryVideoclip } from './port/in-memory.adapter';
import { ServerVideoclip, type EventsLike } from './port/server.adapter';
import { VIDEOCLIP } from './port/tokens';

/**
 * Provide it once, with the dashboard's language and the name it gives itself to the server. The screens then talk to the server the person
 * connected to (through `ApiClient`), or to the in-memory adapter when `memory` is set.
 */
export function provideVideoclip(options: VideoclipOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: VIDEOCLIP_OPTIONS, useValue: options },
    {
      provide: VIDEOCLIP,
      useFactory: () => {
        if (options.memory) return new InMemoryVideoclip();
        const tickets = inject(TicketService);
        // The run's events come over an event stream, which cannot carry a header: the address takes the ticket.
        // The sound of a piece is played by an `<audio>`, which cannot carry a header either.
        return new ServerVideoclip(inject(ApiClient), { openEvents: (url) => new EventSource(tickets.withTicket(url)) as unknown as EventsLike, withTicket: (url) => tickets.withTicket(url), ...(options.client ? { client: options.client } : {}) });
      },
    },
  ]);
}
