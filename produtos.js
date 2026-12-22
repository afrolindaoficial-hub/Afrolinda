// Preços copiados do site antigo: confirme e depois mude para true
const PRECOS_CONFIRMADOS=false;
const BASE="https://azeugral.github.io/afrolinda/img/cat/";
// nome | marca/detalhe | categoria | preço | unidade | foto | preço Pix
const CABELOS=`Front Lace Renata|Sleek, lace frontal|Laces e wigs|255|unidade|022|249.90
Modelo Tendência|Cherey, bio natural|Bio vegetal e bio proteína|142|pacote|023|139.90
Maya|Cherey, bio orgânico|Cabelos orgânicos|65|pacote|024|59.90
Modelo Alessandra|Ser Mulher, 65 cm, 300 g|Entrelace e crochê|129.90|pacote|033
Modelo Duda|Ser Mulher, crochê|Entrelace e crochê|149.90|pacote|034
Modelo Patrícia|Cachos definidos|Entrelace e crochê|139.90|pacote|031
Goivo|Sleek Bundles|Entrelace e crochê|170|pacote|047
Marli|Supreme Hair, liso|Entrelace e crochê|165|pacote|055
Delícia|Supreme Hair, cor T1B/30|Entrelace e crochê|135|pacote|056
Modelo Agnes|Fashion Classic|Entrelace e crochê|99.90|pacote|035
Modelo Hawaii|Fashion Braid|Entrelace e crochê|99.90|pacote|036
ZLP-C20|Cherey, cachos|Entrelace e crochê|99.90|pacote|037
Boho Passion|Cherey, crochê|Entrelace e crochê|79.90|pacote|038
Modelo Perla|Cherey, liso com ondas|Entrelace e crochê|65|pacote|030
Tic Tac Verônica|GH, Bio Premium|Apliques e alongamentos|115|pacote|040
Tic Tac Mirella|GH, Bio Premium|Apliques e alongamentos|115|pacote|041
Tic Tac Virginia|GH, Bio Premium|Apliques e alongamentos|115|pacote|042
Senegalês|Afro Braid|Tranças e jumbo|99.90|pacote|039
Boho Curl|Cherey, tranças|Tranças e jumbo|42|pacote|029
French Curl|Cherey, 24 polegadas|Tranças e jumbo|49.90|pacote|057
Nina Softex|Pacotão|Tranças e jumbo|68.90|pacote|053
Microzizi / Miojinho|Cherey, pacotão|Tranças e jumbo|45|pacote|043
Jumbo Evolution|Cherey|Tranças e jumbo|22|unidade|058
Jumbo Future|Cherey|Tranças e jumbo|19.99|unidade|059
Jumbo Alínea|65 cm|Tranças e jumbo|8.99|unidade|060
Rabo de cavalo Tita|GH, Bio Premium|Apliques e alongamentos|100|unidade|046
Rabo de cavalo Podo|Cherey|Apliques e alongamentos|75|unidade|045
Rabo Marília|Liso longo|Apliques e alongamentos|95|unidade|026
Rabo Ondulado Weng|Por encomenda|Apliques e alongamentos|55|unidade|048
Coque Afro Puff|GH, Organic Line|Apliques e alongamentos|60|unidade|044`;
// nome | descrição | categoria | preço   (adicione |URL-da-foto no fim)
const CUIDADOS=`Pomada Modeladora Premium|Nagô, box braids, twists e baby hair|Pomadas e finalizadores|14.99
Pó Facial Solto Chocolate|Matte, para pele negra|Cosméticos|14.99
Mousse FioFada 150 ml|Definição para tranças|Mousses|22
Finalizador Desmaia Fibra|Desembaraça e alinha fibras|Pomadas e finalizadores|21
Escova para fitagem|Define os cachos|Pentes e escovas|12.99
Escovinha baby hair|Para alinhar e finalizar|Baby hair|3.99
Escovinha para cabelo|Para modelar os fios|Pentes e escovas|3.99
Pente separador de mechas|Divisões precisas|Pentes e escovas|3.99
Pente garfo|Volume e finalização|Pentes e escovas|4.99
Touca de cetim dupla|Com regulagem|Cetim|8.99
Touca de cetim simples|Várias cores|Cetim|4.99
Fronha de cetim|2 por R$ 20,00 (confirme no atendimento)|Cetim|12.99
Esponja Nudred|Tamanhos P, M e G|Produtos masculinos|15.50
Brinco afro pente garfo|MDF, tamanho P|Acessórios afro|5.99
Brincos afro em MDF|Estampas e símbolos|Acessórios afro|5.99
Brincos geométricos|MDF 3 mm envernizado|Acessórios afro|6.99`;
