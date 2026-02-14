/* PREDITECH VTS-100 - FIRMWARE WEB
    Arquivo: assets/js/app.js
    Descrição: Controla MQTT, UI Dinâmica e Geração de Relatórios
*/

// --- 1. CONFIGURAÇÃO E DADOS ---

// Configuração do Broker MQTT (Nuvem Pública com WSS para Netlify)
const brokerUrl = 'wss://broker.hivemq.com:8884/mqtt';
const options = {
    clientId: 'preditech_app_' + Math.random().toString(16).substr(2, 8),
    keepalive: 60,
    clean: true
};

// "Banco de Dados" Simulado (Chaves em minúsculo para bater com o firmware)
const assetDatabase = {
    'vts100': { nome: 'Motor Extrusora A', setor: 'Produção #2', tag: 'MTR-EXT-01' },
    'vts200': { nome: 'Ventilador Exaustão', setor: 'Pintura', tag: 'FAN-PN-05' },
    'vts300': { nome: 'Bomba Hidráulica', setor: 'Utilidades', tag: 'PMP-HYD-03' },
    'default': { nome: 'Dispositivo Não Cadastrado', setor: '--', tag: '--' }
};

// --- 2. INICIALIZAÇÃO (QR CODE & UI) ---

// Lê o ID da URL (ex: index.html?id=vts100)
const urlParams = new URLSearchParams(window.location.search);
// IMPORTANTE: O ID padrão deve ser 'vts100' (minúsculo) para bater com o código do ESP32
const deviceID = urlParams.get('id') || 'vts100'; 

// Carrega dados do equipamento
const dados = assetDatabase[deviceID] || assetDatabase['default'];

// Atualiza a tela com os dados estáticos
document.getElementById('titulo-motor').innerText = dados.nome;
document.getElementById('info-setor').innerText = dados.setor;
document.getElementById('info-tag').innerText = dados.tag;

// Tópicos MQTT Dinâmicos (Ajustados para bater com o Firmware: /temp e /vib)
const topicTemp = `preditech/${deviceID}/temp`;
const topicVib  = `preditech/${deviceID}/vib`;
const topicBat  = `preditech/${deviceID}/bateria`;

console.log(`Sistema iniciado. Monitorando ID: ${deviceID}`);
console.log(`Tópicos: ${topicTemp} e ${topicVib}`);

// --- 3. CONEXÃO MQTT (O "MOTOR" DO SISTEMA) ---

// Conecta ao Broker
const client = mqtt.connect(brokerUrl, options);

client.on('connect', () => {
    console.log('Conectado à Nuvem MQTT via WSS!');
    
    // Inscreve nos tópicos
    client.subscribe(topicTemp);
    client.subscribe(topicVib);
    client.subscribe(topicBat);
    
    // Atualiza status visual (Bolinha Verde)
    setStatusOnline(true);
});

client.on('error', (err) => {
    console.error('Erro MQTT:', err);
    setStatusOnline(false);
});

client.on('offline', () => {
    setStatusOnline(false);
});

// Recebe as mensagens e distribui
client.on('message', (topic, message) => {
    const valor = parseFloat(message.toString());
    atualizarHorario(); // Atualiza "Última leitura"

    if (topic === topicTemp) {
        atualizarCardTemperatura(valor);
    } 
    else if (topic === topicVib) {
        atualizarCardVibracao(valor);
    }
    else if (topic === topicBat) {
        document.getElementById('bat-level').innerText = Math.floor(valor) + "%";
    }
});

// --- 4. FUNÇÕES DE ATUALIZAÇÃO VISUAL (UI) ---

function setStatusOnline(isOnline) {
    const dot = document.getElementById('status-conn');
    const text = document.querySelector('.status-text');
    
    if (isOnline) {
        dot.style.backgroundColor = '#00ff00'; // Verde neon
        dot.style.boxShadow = '0 0 10px #00ff00';
        text.innerText = "ONLINE";
        text.style.color = "#00ff00";
    } else {
        dot.style.backgroundColor = '#555'; // Cinza
        dot.style.boxShadow = 'none';
        text.innerText = "OFFLINE";
        text.style.color = "#777";
    }
}

function atualizarHorario() {
    const agora = new Date();
    document.getElementById('last-seen').innerText = 
        agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function atualizarCardTemperatura(valor) {
    // Atualiza número
    document.getElementById('temp-display').innerText = valor.toFixed(1);
    
    // Atualiza Termômetro Visual
    const liquido = document.getElementById('liquido-temp');
    const label = document.getElementById('label-temp');

    // Limita altura visual entre 0 e 100%
    let altura = valor;
    if (altura > 100) altura = 100;
    if (altura < 0) altura = 0;
    liquido.style.height = altura + "%";

    // Lógica de Cores
    liquido.className = 'termometro-liquido'; // Reseta classes
    label.className = 'status-label'; // Reseta classes

    if (valor >= 70) { // CRÍTICO
        liquido.style.backgroundColor = "#ff1744";
        label.innerText = "CRÍTICO";
        label.style.color = "#ff1744";
        label.style.border = "1px solid #ff1744";
    } else if (valor >= 50) { // ALERTA
        liquido.style.backgroundColor = "#ffea00";
        label.innerText = "ALERTA";
        label.style.color = "#ffea00";
        label.style.border = "1px solid #ffea00";
    } else { // NORMAL
        liquido.style.backgroundColor = "#00bcd4";
        label.innerText = "NORMAL";
        label.style.color = "#00bcd4";
        label.style.border = "1px solid #333";
    }
}

function atualizarCardVibracao(valor) {
    // Atualiza número
    document.getElementById('vib-display').innerText = valor.toFixed(2);

    const icone = document.getElementById('icone-vib');
    const label = document.getElementById('label-vib');

    // Reseta estado
    icone.classList.remove('vibrando-muito');
    label.className = 'status-label';

    if (valor >= 4.0) { // PERIGO
        icone.classList.add('vibrando-muito'); // Ativa animação CSS
        icone.style.color = "#ff1744";
        label.innerText = "PERIGO";
        label.style.color = "#ff1744";
        label.style.border = "1px solid #ff1744";
    } else if (valor >= 2.0) { // ATENÇÃO
        icone.style.color = "#ffea00";
        label.innerText = "ATENÇÃO";
        label.style.color = "#ffea00";
        label.style.border = "1px solid #ffea00";
    } else { // SUAVE
        icone.style.color = "#00e676";
        label.innerText = "SUAVE";
        label.style.color = "#00e676";
        label.style.border = "1px solid #333";
    }
}

// --- 7. GERADOR DE RELATÓRIO PDF (ATUALIZADO COM LOGO) ---

async function gerarRelatorioPDF() {
    // Verifica se a biblioteca carregou
    if (!window.jspdf) {
        alert("Erro: Biblioteca PDF ainda carregando. Tente novamente em 2 segundos.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // --- 1. CABEÇALHO COM LOGO ---
    
    // Tenta pegar a imagem do HTML
    const imgElement = document.getElementById('logo-impresso');
    
    if (imgElement) {
        // Truque para converter a imagem do HTML para dados que o PDF entende
        const canvas = document.createElement("canvas");
        canvas.width = imgElement.naturalWidth;
        canvas.height = imgElement.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(imgElement, 0, 0);
        const imgData = canvas.toDataURL("image/png");
        
        // Adiciona a Logo no PDF (x, y, largura, altura)
        doc.addImage(imgData, 'PNG', 14, 10, 50, 15); 
    } else {
        // Se der erro na imagem, escreve o nome como texto (fallback)
        doc.setFontSize(22);
        doc.setTextColor(0, 188, 212);
        doc.text("PREDITECH", 14, 20);
    }

    // Linha decorativa Azul Neon (Design estilo papel timbrado)
    doc.setDrawColor(0, 188, 212); // Cor da linha (Azul)
    doc.setLineWidth(1);
    doc.line(14, 30, 196, 30); // Desenha linha de fora a fora

    // Título do Documento
    doc.setFontSize(16);
    doc.setTextColor(30, 30, 30); // Cinza escuro
    doc.text("Relatório Técnico de Monitoramento", 14, 45);

    // --- 2. DADOS DO EQUIPAMENTO ---
    doc.setFontSize(10);
    doc.setTextColor(50);
    
    // Pega dados da tela
    const nomeEq = document.getElementById('titulo-motor').innerText;
    const setorEq = document.getElementById('info-setor').innerText;
    const tagEq = document.getElementById('info-tag').innerText;

    doc.text(`Equipamento: ${nomeEq}`, 14, 55);
    doc.text(`Setor: ${setorEq}`, 14, 60);
    doc.text(`Tag ID: ${tagEq}`, 14, 65);
    doc.text(`Data de Emissão: ${new Date().toLocaleString()}`, 14, 70);

    // --- 3. DADOS SIMULADOS (Mock Data) ---
    const historico = [];
    let horaAtual = new Date();
    let tempAtual = parseFloat(document.getElementById('temp-display').innerText) || 45.0;
    let vibAtual = parseFloat(document.getElementById('vib-display').innerText) || 0.5;

    for (let i = 0; i < 24; i++) {
        let tempo = new Date(horaAtual);
        tempo.setHours(horaAtual.getHours() - i);
        
        let tSim = tempAtual + (Math.random() * 5 - 2.5);
        let vSim = vibAtual + (Math.random() * 0.4 - 0.2);
        if(vSim < 0) vSim = 0;

        let statusRow = "NORMAL";
        if (tSim > 70 || vSim > 4.0) statusRow = "CRÍTICO";
        else if (tSim > 50 || vSim > 2.0) statusRow = "ALERTA";

        historico.push([
            tempo.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'}),
            tSim.toFixed(1) + " °C",
            vSim.toFixed(2) + " g",
            statusRow
        ]);
    }

    // --- 4. TABELA ---
    doc.autoTable({
        startY: 80, // Começa um pouco mais para baixo
        head: [['Horário', 'Temperatura', 'Vibração', 'Status']],
        body: historico,
        theme: 'striped', // Tema listrado (fica melhor no papel branco)
        headStyles: { fillColor: [0, 188, 212], textColor: [255, 255, 255] }, // Cabeçalho Azul
        styles: { halign: 'center' },
        didParseCell: function(data) {
            if (data.section === 'body' && data.column.index === 3) {
                if (data.cell.text[0] === 'CRÍTICO') data.cell.styles.textColor = [255, 0, 0];
                else if (data.cell.text[0] === 'ALERTA') data.cell.styles.textColor = [220, 180, 0];
                else data.cell.styles.textColor = [0, 150, 0];
            }
        }
    });

    // --- 5. RODAPÉ ---
    const pageCount = doc.internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text('Relatório gerado automaticamente pelo Sistema VTS-100', 105, 290, null, null, "center");
    }

    doc.save(`Relatorio_${tagEq}.pdf`);
}

// --- 8. SISTEMA DE CHAMADOS (EmailJS) ---

// 1. INICIALIZAÇÃO
// Verifica se carregou e inicia com sua chave
if (window.emailjs) {
    // 🔴 IMPORTANTE: Cole sua Public Key aqui dentro das aspas!
    emailjs.init("mqMzW2ezQUGevGhlE"); 
}

async function abrirChamadoManutencao() {
    
    // --- PASSO 1: O POP-UP PARA DIGITAR O E-MAIL ---
    const emailDestino = prompt("⚠️ ABERTURA DE CHAMADO\n\nPor favor, digite o e-mail do destinatário:");
    
    // Se a pessoa clicou em "Cancelar" ou deixou vazio
    if (emailDestino === null || emailDestino === "") {
        return; // Para a função aqui. Não faz nada.
    }

    // Validação simples: tem que ter um "@" e um "."
    if (!emailDestino.includes("@") || !emailDestino.includes(".")) {
        alert("❌ E-mail inválido! Tente novamente.");
        return;
    }

    // --- PASSO 2: PREPARAÇÃO VISUAL ---
    // Muda o botão para "Enviando..." para o usuário saber que está funcionando
    const btn = document.querySelector('.btn-danger');
    const textoOriginal = btn.innerHTML; // Salva o texto original
    btn.innerHTML = '<span class="material-symbols-outlined">hourglass_top</span> ENVIANDO...';
    btn.disabled = true; // Trava o botão para não clicar 2 vezes

    // --- PASSO 3: COLETA DE DADOS ---
    const tag = document.getElementById('info-tag').innerText;
    const setor = document.getElementById('info-setor').innerText;
    const temp = document.getElementById('temp-display').innerText;
    const vib = document.getElementById('vib-display').innerText;

    // Lógica do Motivo
    let motivo = "Solicitação Preventiva (Manual)";
    if (parseFloat(temp) > 70) motivo = "ALERTA CRÍTICO: Alta Temperatura";
    if (parseFloat(vib) > 4.0) motivo = "ALERTA CRÍTICO: Vibração Excessiva";

    // --- PASSO 4: ENVIO ---
    const parametros = {
        to_email: emailDestino, // O e-mail que a pessoa digitou no pop-up
        tag: tag,
        setor: setor,
        motivo_alerta: motivo,
        temp_valor: temp + " °C",
        vib_valor: vib + " g"
    };

    try {
        // 🔴 IMPORTANTE: Cole seu Service ID e Template ID aqui
        await emailjs.send("service_8qpp7qi", "template_p6i3m48", parametros);
        
        // Sucesso
        alert(`✅ CHAMADO ABERTO COM SUCESSO!\n\nNotificação enviada para: ${emailDestino}`);
        
    } catch (erro) {
        // Erro
        console.error("Erro EmailJS:", erro);
        alert("❌ ERRO AO ENVIAR.\nVerifique se as chaves (IDs) no código estão corretas.");
    }

    // --- PASSO 5: RESTAURA O BOTÃO ---
    btn.innerHTML = textoOriginal;
    btn.disabled = false;
}
// --- 9. LÓGICA DE INSTALAÇÃO PWA ---
let installPrompt = null;
const installBtn = document.getElementById("btn-install");

window.addEventListener("beforeinstallprompt", (e) => {
    // 1. Impede o navegador de mostrar o banner padrão feio na hora errada
    e.preventDefault();
    // 2. Guarda o evento para usar depois
    installPrompt = e;
    // 3. Mostra nosso botão bonito
    installBtn.style.display = "block";
});

installBtn.addEventListener("click", async () => {
    if (!installPrompt) return;
    
    // 4. Mostra o pop-up nativo de instalação do Android
    const result = await installPrompt.prompt();
    console.log(`Resultado da instalação: ${result.outcome}`);
    
    // 5. Esconde o botão e limpa o evento
    installPrompt = null;
    installBtn.style.display = "none";
});

// Se já instalou, esconde o botão
window.addEventListener("appinstalled", () => {
    installBtn.style.display = "none";
});