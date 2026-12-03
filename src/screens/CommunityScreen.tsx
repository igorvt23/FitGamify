import React, { useCallback, useEffect, useState } from "react";
import { Share, Text, View } from "react-native";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { parseCommunityInvite, parseRoomDeadline, latestXpCheckIn } from "../core/community";
import { AvatarEditor, useMascot } from "../state/MascotContext";
import { MonkeyAvatar } from "../components/MonkeyAvatar";
import { StackNavigationProp } from "@react-navigation/stack";
import { RootStackParamList } from "../navigation/RootNavigator";
import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import * as community from "../services/community";
import { ScreenLayout, ResponsiveGrid, ResponsivePanel } from "../components/ResponsiveLayout";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { StatusBanner } from "../components/ui/StatusBanner";
import { WaterReminderCard } from "../state/HydrationContext";

function defaultDeadline() {
  const date = new Date(Date.now() + 7 * 86400000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} 23:59`;
}

export function CommunityScreen() {
  const { authUser, profile, sessions } = useAppContext();
  const { colors, typography } = useTheme();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "Community">>();
  const uid = authUser!.id;
  const [player, setPlayer] = useState<community.PublicPlayer | null>(null);
  const [name, setName] = useState(profile?.displayName ?? "");
  const { avatar } = useMascot();
  const [friendCode, setFriendCode] = useState(route.params?.friend ?? "");
  const [roomCode, setRoomCode] = useState(route.params?.room ?? "");
  const [friends, setFriends] = useState<community.Friendship[]>([]);
  const [players, setPlayers] = useState<Record<string, community.PublicPlayer>>({});
  const [rooms, setRooms] = useState<community.ChallengeRoom[]>([]);
  const [roomName, setRoomName] = useState("");
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [directTarget, setDirectTarget] = useState<string | undefined>();
  const [selected, setSelected] = useState<community.ChallengeRoom | null>(null);
  const [ranking, setRanking] = useState<community.RoomMember[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sharedLink, setSharedLink] = useState("");
  const text = { color: colors.text, fontFamily: typography.body };
  const title = { color: colors.text, fontFamily: typography.heading, fontSize: 20 };

  const refresh = useCallback(async () => {
    const own = await community.getPublicPlayer(uid);
    setPlayer(own);
    if (!own) return;
    setName(own.name);
    const completed = latestXpCheckIn(sessions);
    if (completed) await community.syncChallengeDay(uid, completed);
    const [relations, challenges] = await Promise.all([community.listFriendships(uid), community.listRooms(uid)]);
    const ids = [...new Set(relations.map((item) => item.requester === uid ? item.recipient : item.requester))];
    const others = await Promise.all(ids.map((id) => community.getPublicPlayer(uid, id)));
    setPlayers(Object.fromEntries(others.filter((item): item is community.PublicPlayer => Boolean(item)).map((item) => [item.uid, item])));
    setFriends(relations); setRooms(challenges);
  }, [uid, sessions]);

  useEffect(() => { void refresh().catch((error) => setMessage(community.communityError(error))); }, [refresh]);
  const act = async (operation: () => Promise<void>, success?: string) => {
    if (busy) return;
    setBusy(true); setMessage("");
    try { await operation(); await refresh(); if (success) setMessage(success); }
    catch (error) { setMessage(community.communityError(error)); }
    finally { setBusy(false); }
  };
  const invite = async (kind: "friend" | "room", code: string) => {
    // The deployed origin must be used for friends outside the development machine.
    const origin = typeof window !== "undefined" ? window.location.origin : "https://fitgamify-d83c5.web.app";
    const url = `${origin}/?${kind}=${encodeURIComponent(code)}`;
    setSharedLink(url);
    try { await Share.share({ message: url }); } catch { setMessage("Copie o link exibido abaixo."); }
  };
  const openRoom = async (room: community.ChallengeRoom) => {
    setSelected(room); setRanking([]);
    const member = await community.getRoomMember(uid, room.id);
    if (member?.status !== "accepted") { setMessage(member?.status === "declined" ? "Pedido recusado." : "Aguardando aprovação do criador."); return; }
    setRanking(await community.roomRanking(uid, room.id));
  };

  return <>
    <ScreenLayout style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 20, gap: 20 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <Text style={[title, { fontSize: 26 }]}>Seu clube de treino</Text>
        <Button label="Voltar" variant="ghost" onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("MainTabs")} />
        <Button label="Atualizar" variant="outline" disabled={busy} onPress={() => void act(refresh)} />
      </View>
      <ResponsiveGrid>
        <ResponsivePanel>
          <Card>
            <Text style={title}>Meu perfil de jogador</Text>
            <Text style={text}>Só apelido e avatar são compartilhados. Peso, idade, e-mail e histórico ficam privados.</Text>
            <Input accessibilityLabel="Apelido público" placeholder="Seu apelido" maxLength={30} value={name} onChangeText={setName} />
            <AvatarEditor />
            <Button label={player ? "Salvar perfil" : "Ativar perfil social"} disabled={busy} onPress={() => void act(async () => { setPlayer(await community.savePublicPlayer(uid, name, avatar)); }, "Perfil salvo.")} />
            {player && <><Text selectable style={text}>Meu código: {player.code}</Text><Button label="Compartilhar amizade" variant="outline" onPress={() => void invite("friend", player.code)} /></>}
          </Card>
          <Card>
            <Text style={title}>Amigos</Text>
            <Input accessibilityLabel="Código ou link de amizade" placeholder="Código ou link de amizade" value={friendCode} onChangeText={setFriendCode} autoCapitalize="none" />
            <Button label="Pedir amizade" disabled={busy || !player} onPress={() => void act(async () => { await community.requestFriend(uid, parseCommunityInvite(friendCode).friend ?? friendCode.trim()); }, "Pedido enviado. Aguarde a aceitação.")} />
            {friends.length === 0 && <Text style={text}>Seus pedidos e amigos aparecem aqui.</Text>}
            {friends.filter((item) => item.status !== "declined").map((item) => {
              const otherId = item.requester === uid ? item.recipient : item.requester;
              const other = players[otherId];
              return <Card key={item.id} variant="muted">
                {other && <MonkeyAvatar avatar={other.avatar} size={56} />}
                <Text style={text}>{other?.name ?? "Jogador"} · {item.status === "accepted" ? "Amigo" : "Pedido pendente"}</Text>
                {item.status === "pending" && item.recipient === uid && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Button label="Aceitar" disabled={busy} onPress={() => void act(() => community.answerFriend(uid, item.id, true))} />
                  <Button label="Recusar" variant="outline" disabled={busy} onPress={() => void act(() => community.answerFriend(uid, item.id, false))} />
                </View>}
                {item.status === "accepted" && <Button label="Desafiar" variant="outline" onPress={() => { setDirectTarget(otherId); setMessage(`Desafio direto para ${other?.name ?? "seu amigo"}. Defina nome e prazo ao lado/abaixo.`); }} />}
              </Card>;
            })}
          </Card>
          <WaterReminderCard />
        </ResponsivePanel>
        <ResponsivePanel>
          <Card>
            <Text style={title}>{directTarget ? "Desafio direto" : "Criar sala"}</Text>
            <Text style={text}>Vence quem acumular mais XP. Um dia com treino concluído vale 100 XP. Empates dividem a posição. Entrada depende de aprovação.</Text>
            <Input accessibilityLabel="Nome do desafio" placeholder="Nome do desafio" value={roomName} maxLength={60} onChangeText={setRoomName} />
            <Text style={text}>Até quando? Horário local · AAAA-MM-DD HH:mm</Text>
            <Input accessibilityLabel="Prazo do desafio" value={deadline} onChangeText={setDeadline} />
            <Button label="Criar desafio" disabled={busy || !player} onPress={() => void act(async () => {
              const id = await community.createRoom(uid, roomName, parseRoomDeadline(deadline), directTarget);
              setSharedLink(`${typeof window !== "undefined" ? window.location.origin : "https://fitgamify-d83c5.web.app"}/?room=${id}`);
              setDirectTarget(undefined); setRoomName("");
            }, "Sala criada. Compartilhe o link para pedir entrada.")} />
            {directTarget && <Button label="Trocar para sala em grupo" variant="ghost" onPress={() => setDirectTarget(undefined)} />}
          </Card>
          <Card>
            <Text style={title}>Entrar pelo convite</Text>
            <Input accessibilityLabel="Código ou link da sala" placeholder="Código ou link da sala" value={roomCode} onChangeText={setRoomCode} autoCapitalize="none" />
            <Button label="Pedir entrada" disabled={busy || !player} onPress={() => void act(() => community.requestRoom(uid, parseCommunityInvite(roomCode).room ?? roomCode.trim()), "Pedido enviado ao criador.")} />
          </Card>
          <Card>
            <Text style={title}>Meus desafios</Text>
            {rooms.length === 0 && <Text style={text}>Crie uma sala ou entre por convite.</Text>}
            {rooms.map((room) => <Button key={room.id} label={`${room.name} · ${room.endsAt.toMillis() <= Date.now() ? "Encerrado" : "Em andamento"}`} variant="outline" disabled={busy} onPress={() => void act(() => openRoom(room))} />)}
          </Card>
          {selected && <Card>
            <Text style={title}>{selected.name}</Text>
            <Text style={text}>Até {selected.endsAt.toDate().toLocaleString()} · XP após a aprovação, durante o prazo.</Text>
            {selected.owner === uid && <Button label="Compartilhar sala" variant="outline" onPress={() => void invite("room", selected.id)} />}
            {ranking.map((member) => <Card key={member.uid} variant="muted">
              {member.player && <MonkeyAvatar avatar={member.player.avatar} size={56} />}
              <Text style={text}>{member.player?.name ?? "Jogador"} · {member.status === "accepted" ? `${member.xp ?? 0} XP` : member.status === "pending" ? "Aguardando aprovação" : "Recusado"}</Text>
              {selected.owner === uid && member.status === "pending" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button label="Aprovar" disabled={busy} onPress={() => void act(async () => { await community.answerRoom(uid, selected.id, member.uid, true); await openRoom(selected); })} />
                <Button label="Recusar" variant="outline" disabled={busy} onPress={() => void act(async () => { await community.answerRoom(uid, selected.id, member.uid, false); await openRoom(selected); })} />
              </View>}
            </Card>)}
          </Card>}
        </ResponsivePanel>
      </ResponsiveGrid>
      {sharedLink !== "" && <Card><Text style={title}>Link do convite</Text><Text selectable style={text}>{sharedLink}</Text><Text style={{ color: colors.textMuted }}>Links de localhost só abrem neste computador. Para convidar amigos, use o endereço publicado.</Text></Card>}
    </ScreenLayout>
    {message !== "" && <StatusBanner message={message} onDismiss={() => setMessage("")} />}
  </>;
}
