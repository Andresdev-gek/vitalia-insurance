import { Component, input, model } from '@angular/core';

@Component({
  selector: 'app-search-box',
  template: `
    <label class="form-control w-full max-w-xl">
      <span class="label-text font-semibold mb-1 block">{{ label() }}</span>
      <input
        type="search"
        class="input input-bordered w-full"
        autocomplete="off"
        spellcheck="false"
        [attr.aria-describedby]="'search-help'"
        [value]="value()"
        (input)="value.set($any($event.target).value)"
      />
    </label>
    <p id="search-help" class="text-sm mt-1 opacity-80">{{ help() }}</p>
  `,
})
export class SearchBox {
  readonly label = input.required<string>();
  readonly help = input('');
  readonly value = model('');
}
