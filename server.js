import {WebSocketServer}  from "ws";

const server = new WebSocketServer({ port: 8084 })

// Cấu trúc để lưu trữ các phòng game
// rooms = {
//   'ROOM_ID': {
//     players: [ws1, ws2],
//     gameState: Array(25).fill(0)
//   }
// }

const rooms = {}

console.log('connected port 8084')

// Hàm tạo ID phòng ngẫu nhiên (5 ký tự)
function generateRoomId() {
  return Math.random().toString(36).substring(2, 7).toUpperCase();
}

function broadcast(roomId, message) {
  const room = rooms[roomId];
  if (!room) return;

  room.players.forEach(player => {
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(JSON.stringify(message));
    }
  });
}
server.on('connection' , (ws) => {
  console.log('a client has connected')
  ws.on('message', (message) => {
    const {type , payload} = JSON.parse(message)

    switch (type) {
      case 'CREATE_ROOM': {
        const roomId = generateRoomId()
        rooms[roomId] = {
          players: [{ws: ws}],
          gameBoard: Array(25).fill(0)
        }
        ws.roomId = roomId
        ws.send(JSON.stringify({
          type: 'ROOM_CREATED',
          payload: { roomId }
        }))
        console.log(`room ${roomId} has been created`)
        break
      }

      case 'JOIN_ROOM':{
        const { roomId } = payload
        const room = rooms[roomId]

        if(!room){
          ws.send(JSON.stringify({
            type:'Error',
            payload: {message: 'room ID not found'}
          }))
          return 
        }
        if(room.players.length >= 2) {
          ws.send(JSON.stringify({
            type:'Error',
            payload: {message: 'room full'}
          }))
          return
        }
        room.players.push({ ws: ws })
        ws.roomId = roomId
        console.log(`a player has joined room ${roomId}`)

        broadcast(roomId, {
          type: 'GAME_START',
          payload: { gameBoard: room.gameBoard }
        })
        break
      }

      case 'GAME_MOVE':{
        const { index } = payload
        const roomId = ws.roomId
        const room = rooms[roomId]

        if (!room || room.players.length < 2) return; 

        room.gameBoard[index]++

        broadcast(roomId, {
          type: 'GAME_STATE_UPDATE',
          payload: { gameBoard: room.gameBoard }
        })
        break
      }
      case 'RESTART_GAME': {
        const roomId = ws.roomId
        const room = rooms[roomId]

        if (!room) return
      
        room.gameBoard = Array(25).fill(0)

        broadcast(roomId, {
          type: 'GAME_STATE_UPDATE', 
          payload: { gameBoard: room.gameBoard }
        })
        break
      }
    }
  })
  ws.on('close', () => {
    console.log('a player has disconnected')
    const roomId = ws.roomId
    const room = rooms[roomId]

    if (!room) return

    // Thông báo cho người chơi còn lại
    broadcast(roomId, {
      type: 'OPPONENT_LEFT'
    });

    // Xóa phòng
    delete rooms[roomId]
    console.log(`room ${roomId} deleted`)
  })
})