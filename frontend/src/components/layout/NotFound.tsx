import { Link } from 'react-router'

/** "This deal doesn't exist. It may have been deleted." with a link back to the list. */
export function NotFound({ message, backTo, backLabel }: { message: string; backTo: string; backLabel: string }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-panel bg-panel p-8 text-center">
      <p className="font-serif text-[20px]">{message}</p>
      <Link to={backTo} className="mt-4 inline-block font-medium text-cerulean-text hover:underline">
        {backLabel}
      </Link>
    </div>
  )
}
