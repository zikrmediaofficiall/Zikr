import { Container } from '@/components/ui/container';

export default function RootLoading() {
  return (
    <Container className="py-20 flex items-start justify-center min-h-[100svh] pt-[30vh]">
      <div className="flex flex-col items-center gap-4" data-route-fallback="root">
        <div
          className="w-10 h-10 rounded-full border-4 border-brand-gold/30 border-t-brand-gold animate-spin"
          data-route-fallback-spinner=""
        />
        <p className="text-brand-cream/60 text-sm" data-route-fallback-text="">
          جاري التحميل...
        </p>
      </div>
    </Container>
  );
}
