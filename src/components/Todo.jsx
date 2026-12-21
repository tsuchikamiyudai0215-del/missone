// 未実装の場所の目印(点線の枠)。担当の部品を作ったら、使うのをやめる。
//   例: <Todo>① ユーザアイコン</Todo>

export default function Todo({ children }) {
  return <p className="todo">TODO:{children}</p>;
}
