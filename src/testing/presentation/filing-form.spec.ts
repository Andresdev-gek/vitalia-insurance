import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RequestsRepository } from '../../app/application/ports/requests.repository';
import { FilingForm } from '../../app/presentation/organisms/filing-form';
import { FakeRequestsRepository } from '../fakes';

describe('Filing form', () => {
  let repository: FakeRequestsRepository;
  let fixture: ComponentFixture<FilingForm>;
  const html = () => fixture.nativeElement as HTMLElement;
  const refresh = () => {
    TestBed.tick();
    fixture.detectChanges();
  };
  const field = (label: string) => {
    const element = [...html().querySelectorAll('label')].find((l) => l.textContent?.includes(label));
    return html().querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`#${element!.getAttribute('for')}`)!;
  };
  const type = (label: string, value: string) => {
    const control = field(label);
    control.value = value;
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'));
    refresh();
  };
  const submit = () => {
    html().querySelector('form')!.dispatchEvent(new Event('submit'));
    refresh();
  };
  const fillValidForm = () => {
    type('Tipo de documento', 'CC');
    type('Número de documento', '52814377');
    type('Servicio', 'SRV-0412');
    type('Prioridad', 'URGENT');
    type('Diagnóstico CIE-10', 'K80.2');
    type('Teléfono de contacto', '3001234567');
    type('Justificación clínica', 'Dolor persistente de rodilla con limitación funcional.');
  };

  beforeEach(() => {
    repository = new FakeRequestsRepository();
    TestBed.configureTestingModule({ providers: [{ provide: RequestsRepository, useValue: repository }] });
    fixture = TestBed.createComponent(FilingForm);
    refresh();
  });

  it('shows no errors before the analyst interacts', () => {
    // Assert
    expect(html().querySelector('#error-summary')).toBeNull();
    expect(html().querySelector('[aria-invalid="true"]')).toBeNull();
  });

  it('lists every invalid field in a summary and marks each control as invalid', () => {
    // Act
    submit();

    // Assert
    expect(html().querySelectorAll('#error-summary li')).toHaveLength(7);
    expect(html().querySelectorAll('[aria-invalid="true"]')).toHaveLength(7);
    expect(repository.filed).toHaveLength(0);
  });

  it('links each error message to its field through aria-describedby', () => {
    // Act
    submit();

    // Assert
    const phone = field('Teléfono de contacto');
    const message = html().querySelector(`#${phone.getAttribute('aria-describedby')!.split(' ').pop()}`);
    expect(message?.textContent).toContain('El teléfono debe tener 10 dígitos.');
  });

  it('marks required fields so assistive technology announces them', () => {
    // Assert
    expect(field('Servicio').required).toBe(true);
  });

  it('turns off autofill and spellcheck on the clinical justification', () => {
    // Assert
    const justification = field('Justificación clínica');
    expect(justification.getAttribute('autocomplete')).toBe('off');
    expect(justification.getAttribute('spellcheck')).toBe('false');
  });

  it('shows the receipt with the id and the deadline after filing, and empties the form', () => {
    // Arrange
    fillValidForm();

    // Act
    submit();

    // Assert
    expect(html().querySelector('#filing-success')?.textContent).toContain('Solicitud radicada');
    expect(html().textContent).toContain('AUT-2026-0050001');
    expect(html().querySelector('form')).toBeNull();
  });
});
