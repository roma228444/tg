import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";

export default function App() {
  const [balance, setBalance] = useState<number>(0);
  const [status, setStatus] = useState<string>("");
  const [userId, setUserId] = useState<number | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [shopItems, setShopItems] = useState<any[]>([]);
  const [adReward, setAdReward] = useState<number>(5);

  // Admin fields
  const [newItemName, setNewItemName] = useState("");
  const [newItemCost, setNewItemCost] = useState(0);

  // Modal fields
  const [recipient, setRecipient] = useState("");
  const [showInput, setShowInput] = useState(false);
  const [pendingAction, setPendingAction] = useState<null | "withdraw" | {item: string, cost: number}>(null);

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.expand();
      const user = tg.initDataUnsafe?.user;
      if (user?.id) {
        setUserId(user.id);
        loadBalance(user.id);
        loadHistory(user.id);
        loadShop();
        loadConfig();
      }
    }
  }, []);

  async function loadBalance(uid: number) {
    try {
      const res = await fetch(`/api/balance?user_id=${uid}`);
      const data = await res.json();
      setBalance(data.balance);
    } catch (e) {
      console.error("Ошибка загрузки баланса", e);
    }
  }

  async function loadHistory(uid: number) {
    try {
      const res = await fetch(`/api/history?user_id=${uid}`);
      const data = await res.json();
      setHistory(data.history || []);
    } catch (e) {
      console.error("Ошибка загрузки истории", e);
    }
  }

  async function loadShop() {
    try {
      const res = await fetch("/api/shop");
      const data = await res.json();
      setShopItems(data.items || []);
    } catch (e) {
      console.error("Ошибка загрузки магазина", e);
    }
  }

  async function loadConfig() {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      setAdReward(data.adReward || 5);
    } catch (e) {
      console.error("Ошибка загрузки конфига", e);
    }
  }

  async function watchAd() {
    if (!userId) return;
    setStatus("Запускаем рекламу...");

    setTimeout(async () => {
      try {
        const res = await fetch("/api/ad_complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: userId, reward: adReward }),
        });
        const data = await res.json();
        if (data.ok) {
          setBalance(data.balance);
          setStatus(`✅ Зачислено ${data.gained} монет!`);
          loadHistory(userId);
        } else {
          setStatus("Ошибка: " + data.error);
        }
      } catch (e) {
        setStatus("Ошибка сети");
      }
    }, 5000);
  }

  function handleWithdrawClick() {
    setPendingAction("withdraw");
    setShowInput(true);
  }

  function handleBuyClick(item: string, cost: number) {
    setPendingAction({ item, cost });
    setShowInput(true);
  }

  async function confirmAction() {
    if (!userId || !pendingAction) return;

    if (pendingAction === "withdraw") {
      const res = await fetch("/api/withdraw", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ user_id: userId, recipient }),
      });
      const data = await res.json();
      setStatus(data.msg);
      loadBalance(userId);
      loadHistory(userId);
    } else {
      const { item, cost } = pendingAction;
      const res = await fetch("/api/buy", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ user_id: userId, item, cost, recipient }),
      });
      const data = await res.json();
      setStatus(data.msg);
      loadBalance(userId);
      loadHistory(userId);
    }

    setShowInput(false);
    setRecipient("");
    setPendingAction(null);
  }

  async function addShopItem() {
    try {
      const res = await fetch("/api/shop_add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newItemName, cost: newItemCost }),
      });
      const data = await res.json();
      setStatus(data.msg);
      setNewItemName("");
      setNewItemCost(0);
      loadShop();
    } catch (e) {
      setStatus("Ошибка при добавлении товара");
    }
  }

  async function updateAdReward() {
    try {
      const res = await fetch("/api/config_update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adReward }),
      });
      const data = await res.json();
      setStatus(data.msg);
    } catch (e) {
      setStatus("Ошибка при обновлении цены просмотра");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <Card className="w-full max-w-md shadow-lg rounded-2xl">
        <CardContent className="flex flex-col items-center p-6 space-y-4">
          <h2 className="text-xl font-bold">🎁 Баланс: {balance} монет</h2>

          <Tabs defaultValue="earn" className="w-full">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="earn">Заработать</TabsTrigger>
              <TabsTrigger value="shop">Магазин</TabsTrigger>
              <TabsTrigger value="history">История</TabsTrigger>
              <TabsTrigger value="admin">Админ</TabsTrigger>
            </TabsList>

            <TabsContent value="earn" className="flex flex-col space-y-2">
              <Button className="w-full" onClick={watchAd}>
                Смотреть рекламу (+{adReward})
              </Button>
              <Button className="w-full" variant="secondary" onClick={handleWithdrawClick}>
                Вывод
              </Button>
            </TabsContent>

            <TabsContent value="shop" className="flex flex-col space-y-2">
              {shopItems.map((item, i) => (
                <Button key={i} onClick={() => handleBuyClick(item.name, item.cost)}>
                  {item.name} - {item.cost} монет
                </Button>
              ))}
            </TabsContent>

            <TabsContent value="history">
              <ul className="text-sm space-y-1 max-h-48 overflow-y-auto">
                {history.length === 0 && <li>История пуста</li>}
                {history.map((h, i) => (
                  <li key={i}>
                    {h.created_at}: {h.note} {h.amount > 0 ? `+${h.amount}` : h.amount}
                  </li>
                ))}
              </ul>
            </TabsContent>

            <TabsContent value="admin" className="space-y-3">
              <div>
                <h3 className="font-semibold">⚙️ Настройка награды</h3>
                <Input
                  type="number"
                  value={adReward}
                  onChange={(e) => setAdReward(Number(e.target.value))}
                />
                <Button onClick={updateAdReward} className="mt-2">
                  Сохранить награду
                </Button>
              </div>

              <div>
                <h3 className="font-semibold">🛒 Добавить товар</h3>
                <Input
                  placeholder="Название товара"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                />
                <Input
                  type="number"
                  placeholder="Цена"
                  value={newItemCost}
                  onChange={(e) => setNewItemCost(Number(e.target.value))}
                />
                <Button onClick={addShopItem} className="mt-2">
                  Добавить товар
                </Button>
              </div>
            </TabsContent>
          </Tabs>

          {showInput && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <Card className="p-4 w-full max-w-sm">
                <h3 className="font-semibold mb-2">Введите данные</h3>
                <Input
                  placeholder="Куда отправить / Email / Номер"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
                <div className="flex justify-between mt-4">
                  <Button onClick={confirmAction}>Подтвердить</Button>
                  <Button variant="secondary" onClick={() => setShowInput(false)}>Отмена</Button>
                </div>
              </Card>
            </div>
          )}

          {status && <p className="text-sm text-gray-700">{status}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
