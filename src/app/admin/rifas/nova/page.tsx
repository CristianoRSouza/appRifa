import { RaffleForm } from "@/components/admin/raffle-form";

export const metadata = { title: "Nova rifa" };

export default function NewRafflePage() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-extrabold">Nova rifa</h1>
      <RaffleForm />
    </div>
  );
}
