import { HomeIcon, TransactionsIcon, TransferIcon } from "../../components/Icons";
import { SidebarItem } from "../../components/ui/SidebarItem";

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex">
      <div className="w-72 border-r border-slate-300 min-h-screen mr-4 pt-28">
        <div>
          <SidebarItem href={"/dashboard"} icon={<HomeIcon />} title="Home" />
          <SidebarItem href={"/transfer"} icon={<TransferIcon />} title="Transfer" />
          <SidebarItem href={"/transactions"} icon={<TransactionsIcon />} title="Transactions" />
        </div>
      </div>
      {children}
    </div>
  );
}

// Icons Fetched from https://heroicons.com/
