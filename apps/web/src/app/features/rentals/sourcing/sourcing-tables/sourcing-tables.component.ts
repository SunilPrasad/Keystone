/** The four Sourcing tables, one row per person and a team row (RNT-SRC-002, RNT-SRC-004). */
import { Component, computed, input } from '@angular/core';
import {
  clientRates,
  ClientCounts,
  PROPERTY_KINDS,
  propertyRates,
  PropertyCounts,
  SourcingTotals,
} from '@keystone/rules';
import { percent } from '../../../../shared/format';
import { KIND_LABEL } from '../sourcing-form';

const oneDecimal = (value: number | null) => (value === null ? '—' : value.toFixed(1));

@Component({
  selector: 'ks-sourcing-tables',
  templateUrl: './sourcing-tables.component.html',
  styleUrl: './sourcing-tables.component.css',
})
export class SourcingTablesComponent {
  readonly totals = input.required<SourcingTotals>();
  readonly names = input.required<ReadonlyMap<string, string>>();

  protected readonly percent = percent;
  protected readonly oneDecimal = oneDecimal;

  protected readonly propertyTables = computed(() =>
    PROPERTY_KINDS.map((kind) => {
      const table = this.totals().property[kind];
      return {
        kind,
        label: KIND_LABEL[kind],
        rows: this.withNames(table.byPerson, propertyRates),
        team: { counts: table.team, ...propertyRates(table.team) },
      };
    }),
  );
  protected readonly clientTable = computed(() => {
    const table = this.totals().client;
    return {
      rows: this.withNames(table.byPerson, clientRates),
      team: { counts: table.team, ...clientRates(table.team) },
    };
  });

  private withNames<C extends PropertyCounts | ClientCounts, R>(
    byPerson: ReadonlyMap<string, C>,
    rates: (counts: C) => R,
  ) {
    return [...byPerson]
      .map(([rosterId, counts]) => ({
        rosterId,
        name: this.names().get(rosterId) ?? '',
        counts,
        ...rates(counts),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}
