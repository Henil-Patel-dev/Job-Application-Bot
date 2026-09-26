export default function StatCard({
  title,
  value,
  change,
  icon: Icon,
  description,
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">

      <div className="flex justify-between items-start">

        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
          {Icon && <Icon size={21} />}
        </div>

        {change && (
          <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
            {change}
          </span>
        )}

      </div>

      <h2 className="text-2xl font-bold mt-5">
        {value}
      </h2>

      <p className="text-sm font-medium text-slate-600 mt-1">
        {title}
      </p>

      {description && (
        <p className="text-xs text-slate-400 mt-1">
          {description}
        </p>
      )}

    </div>
  );
}