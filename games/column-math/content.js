// Column math — word-problem templates (our own wording). Data only: the numbers are made by engine.js.
// Loads via <script src="content.js"> (before or after engine.js, but before a problem round) or require().
// Placeholders: {a} {b} {c} = numbers made by the engine's generator of that template;
// {x|one|few|many} = the number + the Ukrainian noun form for it (21 картка, 22 картки, 25 карток; 11–14 = many);
// `say` (resolved by the engine when the problem is made): {n} / {n|one|few|many} = the answer.
// `range` = [lo, hi] of the main quantity of that wording (the template's default is in the engine).
// Plan: .pi/plan-column-math-2.md. Types: types/column-math.d.ts.
'use strict';

(() => {
  /** @type {CMTemplate[]} */
  const templates = [
    // ---- add / subtract, one step ----
    {
      id: 'total',
      cat: 'add',
      wordings: [
        {
          es: 'En la grada norte del estadio hay {a} aficionados y en la grada sur hay {b}. ¿Cuántos aficionados hay en total?',
          uk: 'На північній трибуні стадіону {a|уболівальник|уболівальники|уболівальників}, а на південній — {b}. Скільки всього уболівальників?',
          say: { es: '▶ Hay {n} aficionados en total.', uk: '▶ Усього {n|уболівальник|уболівальники|уболівальників}.' },
        },
        {
          es: 'La biblioteca del cole tiene {a} libros de cuentos y {b} libros de ciencias. ¿Cuántos libros tiene en total?',
          uk: 'У шкільній бібліотеці {a|книжка|книжки|книжок} із казками і {b|книжка|книжки|книжок} про науку. Скільки всього книжок?',
          say: { es: '▶ Tiene {n} libros en total.', uk: '▶ Усього {n|книжка|книжки|книжок}.' },
        },
        {
          es: 'Una tienda de deportes vendió {a} camisetas en verano y {b} camisetas en invierno. ¿Cuántas camisetas vendió en total?',
          uk: 'Спортивний магазин улітку продав {a|футболку|футболки|футболок}, а взимку — {b}. Скільки футболок продано всього?',
          say: { es: '▶ Vendió {n} camisetas en total.', uk: '▶ Продано {n|футболку|футболки|футболок}.' },
        },
      ],
    },
    {
      id: 'left',
      cat: 'add',
      wordings: [
        {
          es: 'En la tienda de deportes había {a} balones. Hoy han vendido {b}. ¿Cuántos balones quedan?',
          uk: 'У спортивному магазині було {a|м’яч|м’ячі|м’ячів}. Сьогодні продали {b}. Скільки м’ячів залишилось?',
          say: { es: '▶ Quedan {n} balones.', uk: '▶ Залишилось {n|м’яч|м’ячі|м’ячів}.' },
        },
        {
          es: 'Había {a} entradas para la final. Ya se han vendido {b}. ¿Cuántas entradas quedan?',
          uk: 'На фінал було {a|квиток|квитки|квитків}. Уже продали {b}. Скільки квитків залишилось?',
          say: { es: '▶ Quedan {n} entradas.', uk: '▶ Залишилось {n|квиток|квитки|квитків}.' },
        },
        {
          es: 'Un camión llevaba {a} kg de naranjas. Ha dejado {b} kg en el mercado. ¿Cuántos kg le quedan?',
          uk: 'Вантажівка везла {a} кг апельсинів. На ринку вона залишила {b} кг. Скільки кілограмів у неї залишилось?',
          say: { es: '▶ Le quedan {n} kg.', uk: '▶ Залишилось {n} кг.' },
        },
      ],
    },
    {
      id: 'change',
      cat: 'add',
      wordings: [
        {
          es: 'En la hucha del equipo había {a} €. Ahora hay {c} €. ¿Cuántos euros han metido?',
          uk: 'У скарбничці команди було {a} €. Тепер там {c} €. Скільки євро поклали?',
          say: { es: '▶ Han metido {n} €.', uk: '▶ Поклали {n} €.' },
        },
        {
          es: 'El club tenía {a} socios. Ahora tiene {c} socios. ¿Cuántos socios nuevos hay?',
          uk: 'У клубі було {a|член|члени|членів}. Тепер їх {c}. Скільки нових членів?',
          say: { es: '▶ Hay {n} socios nuevos.', uk: '▶ Нових членів клубу — {n}.' },
        },
        {
          es: 'Marta tenía {a} cromos. Ha comprado más y ahora tiene {c}. ¿Cuántos cromos ha comprado?',
          uk: 'У Марти було {a|картка|картки|карток}. Вона купила ще, і тепер їх {c}. Скільки карток вона купила?',
          say: { es: '▶ Ha comprado {n} cromos.', uk: '▶ Вона купила {n|картку|картки|карток}.' },
          range: [120, 1500],
        },
      ],
    },
    {
      id: 'more',
      cat: 'add',
      wordings: [
        {
          es: 'En el parque hay {a} árboles. En el bosque hay {b} árboles más que en el parque. ¿Cuántos árboles hay en el bosque?',
          uk: 'У парку {a|дерево|дерева|дерев}. У лісі на {b|дерево|дерева|дерев} більше, ніж у парку. Скільки дерев у лісі?',
          say: { es: '▶ En el bosque hay {n} árboles.', uk: '▶ У лісі {n|дерево|дерева|дерев}.' },
        },
        {
          es: 'Un camión lleva {a} kg de fruta. Otro camión lleva {b} kg más. ¿Cuántos kg lleva el otro camión?',
          uk: 'Одна вантажівка везе {a} кг фруктів. Друга везе на {b} кг більше. Скільки кілограмів везе друга вантажівка?',
          say: { es: '▶ Lleva {n} kg.', uk: '▶ Вона везе {n} кг.' },
        },
        {
          es: 'El lunes Leo dio {a} pasos. El martes dio {b} pasos más. ¿Cuántos pasos dio el martes?',
          uk: 'У понеділок Лео зробив {a|крок|кроки|кроків}. У вівторок — на {b|крок|кроки|кроків} більше. Скільки кроків він зробив у вівторок?',
          say: { es: '▶ Dio {n} pasos el martes.', uk: '▶ У вівторок він зробив {n|крок|кроки|кроків}.' },
        },
      ],
    },
    {
      id: 'fewer',
      cat: 'add',
      wordings: [
        {
          es: 'Un estadio tiene {a} asientos. Otro estadio tiene {b} asientos menos. ¿Cuántos asientos tiene el otro estadio?',
          uk: 'У стадіону {a|місце|місця|місць}. В іншого стадіону на {b|місце|місця|місць} менше. Скільки місць в іншого стадіону?',
          say: { es: '▶ Tiene {n} asientos.', uk: '▶ В іншого {n|місце|місця|місць}.' },
        },
        {
          es: 'Una tienda vendió {a} camisetas el año pasado. Este año ha vendido {b} camisetas menos. ¿Cuántas camisetas ha vendido este año?',
          uk: 'Торік магазин продав {a|футболку|футболки|футболок}. Цього року — на {b|футболку|футболки|футболок} менше. Скільки футболок продано цього року?',
          say: { es: '▶ Este año ha vendido {n} camisetas.', uk: '▶ Цього року продано {n|футболку|футболки|футболок}.' },
        },
        {
          es: 'Un tren hace un viaje de {a} km. Otro viaje es {b} km más corto. ¿Cuántos km tiene el otro viaje?',
          uk: 'Потяг їде {a} км. Інша подорож на {b} км коротша. Скільки кілометрів в іншій подорожі?',
          say: { es: '▶ Tiene {n} km.', uk: '▶ Інша подорож — {n} км.' },
        },
      ],
    },
    {
      id: 'diff',
      cat: 'add',
      wordings: [
        {
          es: 'El equipo rojo tiene {a} cromos y el equipo azul tiene {b}. ¿Cuántos cromos más tiene el equipo rojo?',
          uk: 'У червоної команди {a|картка|картки|карток}, а в синьої — {b}. На скільки карток більше в червоної команди?',
          say: { es: '▶ Tiene {n} cromos más.', uk: '▶ У червоної команди на {n|картку|картки|карток} більше.' },
        },
        {
          es: 'Un colegio tiene {a} libros y otro tiene {b}. ¿Cuántos libros más tiene el primero?',
          uk: 'В одній школі {a|книжка|книжки|книжок}, а в іншій — {b}. На скільки книжок більше в першій школі?',
          say: { es: '▶ Tiene {n} libros más.', uk: '▶ У першій школі на {n|книжку|книжки|книжок} більше.' },
          range: [150, 900],
        },
        {
          es: 'La pista A mide {a} m y la pista B mide {b} m. ¿Cuántos metros más mide la pista A?',
          uk: 'Доріжка А має {a} м, а доріжка Б — {b} м. На скільки метрів доріжка А довша?',
          say: { es: '▶ Mide {n} m más.', uk: '▶ Вона довша на {n} м.' },
          range: [150, 4000],
        },
      ],
    },

    // ---- multiplication, one step ----
    {
      id: 'groups',
      cat: 'mul',
      wordings: [
        {
          es: 'En el almacén hay {a} cajas con {b} balones en cada caja. ¿Cuántos balones hay en total?',
          uk: 'На складі {a|коробка|коробки|коробок}, у кожній коробці — {b|м’яч|м’ячі|м’ячів}. Скільки всього м’ячів?',
          say: { es: '▶ Hay {n} balones en total.', uk: '▶ Усього {n|м’яч|м’ячі|м’ячів}.' },
          range: [12, 999],
        },
        {
          es: 'Un colegio compra {a} paquetes de folios. Cada paquete tiene {b} folios. ¿Cuántos folios compra?',
          uk: 'Школа купує {a|пачку|пачки|пачок} паперу. У кожній пачці {b|аркуш|аркуші|аркушів}. Скільки аркушів вона купує?',
          say: { es: '▶ Compra {n} folios.', uk: '▶ Вона купує {n|аркуш|аркуші|аркушів}.' },
          range: [100, 500],
        },
        {
          es: 'Hay {a} autobuses con {b} niños en cada uno. ¿Cuántos niños hay en total?',
          uk: 'Є {a|автобус|автобуси|автобусів}, у кожному — {b|дитина|дитини|дітей}. Скільки всього дітей?',
          say: { es: '▶ Hay {n} niños en total.', uk: '▶ Усього {n|дитина|дитини|дітей}.' },
          range: [25, 55],
        },
      ],
    },
    {
      id: 'price',
      cat: 'mul',
      wordings: [
        {
          es: 'Compramos {a} entradas para el partido. Cada entrada cuesta {b} €. ¿Cuánto cuestan en total?',
          uk: 'Ми купуємо {a|квиток|квитки|квитків} на матч. Кожен квиток коштує {b} €. Скільки це коштує разом?',
          say: { es: '▶ Cuestan {n} € en total.', uk: '▶ Разом {n} €.' },
          range: [5, 60],
        },
        {
          es: 'Una camiseta del equipo cuesta {b} €. Queremos comprar {a} camisetas. ¿Cuánto tenemos que pagar?',
          uk: 'Футболка команди коштує {b} €. Ми хочемо купити {a|футболку|футболки|футболок}. Скільки треба заплатити?',
          say: { es: '▶ Tenemos que pagar {n} €.', uk: '▶ Треба заплатити {n} €.' },
          range: [8, 40],
        },
        {
          es: 'En el mercado, un kilo de manzanas cuesta {b} €. Compramos {a} kilos. ¿Cuánto pagamos?',
          uk: 'На ринку кілограм яблук коштує {b} €. Ми купуємо {a|кілограм|кілограми|кілограмів}. Скільки ми платимо?',
          say: { es: '▶ Pagamos {n} €.', uk: '▶ Ми платимо {n} €.' },
          range: [3, 15],
        },
        {
          es: 'Una entrada al zoo cuesta {b} €. En la excursión vamos {a} niños y cada uno necesita una entrada. ¿Cuánto cuestan todas las entradas?',
          uk: 'Квиток до зоопарку коштує {b} €. На екскурсії нас {a} і кожному потрібен квиток. Скільки коштують усі квитки?',
          say: { es: '▶ Todas las entradas cuestan {n} €.', uk: '▶ Усі квитки коштують {n} €.' },
          range: [5, 25],
        },
      ],
    },
    {
      id: 'double',
      cat: 'mul',
      wordings: [
        {
          es: 'Leo tiene {a} cromos. Su amigo tiene el doble. ¿Cuántos cromos tiene su amigo?',
          uk: 'У Лео {a|картка|картки|карток}. У його друга вдвічі більше. Скільки карток у друга?',
          say: { es: '▶ Su amigo tiene {n} cromos.', uk: '▶ У друга {n|картка|картки|карток}.' },
          range: [12, 2000],
        },
        {
          es: 'Un paquete de arroz pesa {a} g. Una bolsa grande pesa el doble. ¿Cuántos gramos pesa la bolsa?',
          uk: 'Пачка рису важить {a} г. Великий мішок важить удвічі більше. Скільки грамів важить мішок?',
          say: { es: '▶ La bolsa pesa {n} g.', uk: '▶ Мішок важить {n} г.' },
          range: [120, 800],
        },
        {
          es: 'En la granja hay {a} gallinas. Hay el doble de pollitos. ¿Cuántos pollitos hay?',
          uk: 'На фермі {a|курка|курки|курей}. Курчат удвічі більше. Скільки курчат?',
          say: { es: '▶ Hay {n} pollitos.', uk: '▶ Курчат {n}.' },
          range: [20, 500],
        },
        {
          es: 'Un libro de la biblioteca tiene {a} páginas. Otro libro tiene el doble. ¿Cuántas páginas tiene el otro libro?',
          uk: 'Одна книжка з бібліотеки має {a|сторінку|сторінки|сторінок}. Інша книжка має вдвічі більше. Скільки сторінок в іншій книжці?',
          say: { es: '▶ Tiene {n} páginas.', uk: '▶ В іншій {n|сторінка|сторінки|сторінок}.' },
          range: [40, 450],
        },
      ],
    },
    {
      id: 'triple',
      cat: 'mul',
      wordings: [
        {
          es: 'En el club hay {a} jugadores. En la ciudad hay el triple. ¿Cuántos jugadores hay en la ciudad?',
          uk: 'У клубі {a|гравець|гравці|гравців}. У місті їх утричі більше. Скільки гравців у місті?',
          say: { es: '▶ En la ciudad hay {n} jugadores.', uk: '▶ У місті {n|гравець|гравці|гравців}.' },
          range: [12, 1000],
        },
        {
          es: 'Un camino del parque mide {a} m. El camino del bosque mide el triple. ¿Cuántos metros mide el camino del bosque?',
          uk: 'Доріжка в парку має {a} м. Лісова доріжка втричі довша. Скільки метрів має лісова доріжка?',
          say: { es: '▶ Mide {n} m.', uk: '▶ Вона має {n} м.' },
          range: [20, 1000],
        },
        {
          es: 'En la cocina hay {a} huevos. Para la tortilla grande necesitamos el triple. ¿Cuántos huevos necesitamos?',
          uk: 'На кухні є {a|яйце|яйця|яєць}. Для великого омлету потрібно втричі більше. Скільки яєць потрібно?',
          say: { es: '▶ Necesitamos {n} huevos.', uk: '▶ Потрібно {n|яйце|яйця|яєць}.' },
          range: [2, 12],
        },
        {
          es: 'El año pasado fueron {a} niños de excursión. Este año fueron el triple. ¿Cuántos niños fueron este año?',
          uk: 'Торік на екскурсію поїхало {a|дитина|дитини|дітей}. Цього року — утричі більше. Скільки дітей поїхало цього року?',
          say: { es: '▶ Este año fueron {n} niños.', uk: '▶ Цього року поїхало {n|дитина|дитини|дітей}.' },
          range: [12, 300],
        },
      ],
    },
    {
      id: 'times',
      cat: 'mul',
      wordings: [
        {
          es: 'Un camino mide {a} m. Una carretera mide {b} veces más. ¿Cuántos metros mide la carretera?',
          uk: 'Стежка завдовжки {a} м. Дорога довша у {b|раз|рази|разів}. Скільки метрів завдовжки дорога?',
          say: { es: '▶ La carretera mide {n} m.', uk: '▶ Дорога завдовжки {n} м.' },
          range: [10, 500],
        },
        {
          es: 'En la tienda un balón cuesta {a} €. Una bicicleta cuesta {b} veces más. ¿Cuánto cuesta la bicicleta?',
          uk: 'У магазині м’яч коштує {a} €. Велосипед дорожчий у {b|раз|рази|разів}. Скільки коштує велосипед?',
          say: { es: '▶ La bicicleta cuesta {n} €.', uk: '▶ Велосипед коштує {n} €.' },
          range: [8, 30],
        },
        {
          es: 'El camino de la casa de Nico al cole mide {a} m. El camino al estadio mide {b} veces más. ¿Cuántos metros mide el camino al estadio?',
          uk: 'Дорога від дому Ніко до школи — {a} м. До стадіону вона довша у {b|раз|рази|разів}. Скільки метрів до стадіону?',
          say: { es: '▶ El camino al estadio mide {n} m.', uk: '▶ До стадіону {n} м.' },
          range: [50, 900],
        },
      ],
    },
    {
      id: 'combos',
      cat: 'mul',
      wordings: [
        {
          es: 'Tengo {a} camisetas y {b} pantalones de fútbol. ¿Cuántas equipaciones distintas puedo formar?',
          uk: 'У мене {a|футболка|футболки|футболок} і {b|шорти|шорти|шортів}. Скільки різних комплектів форми я можу скласти?',
          say: { es: '▶ Puedo formar {n} equipaciones.', uk: '▶ Я можу скласти {n|комплект|комплекти|комплектів}.' },
        },
        {
          es: 'En una heladería hay {a} sabores y {b} tipos de cucurucho. Eliges un sabor y un cucurucho. ¿Cuántas combinaciones distintas hay?',
          uk: 'У морозивниці є {a|смак|смаки|смаків} і {b|вид|види|видів} ріжка. Обираєш один смак і один ріжок. Скільки різних комбінацій можна зробити?',
          say: { es: '▶ Hay {n} combinaciones.', uk: '▶ Є {n|комбінація|комбінації|комбінацій}.' },
        },
        {
          es: 'En el comedor del cole hay {a} primeros platos y {b} postres. Eliges un primer plato y un postre. ¿Cuántos menús distintos hay?',
          uk: 'У шкільній їдальні є {a|перша страва|перші страви|перших страв} і {b|десерт|десерти|десертів}. Обираєш одну першу страву й один десерт. Скільки різних обідів можна скласти?',
          say: { es: '▶ Hay {n} menús distintos.', uk: '▶ Можна скласти {n|обід|обіди|обідів}.' },
        },
      ],
    },
    {
      id: 'laps',
      cat: 'mul',
      wordings: [
        {
          es: 'La pista del parque mide {a} m. Marta corre {b} vueltas. ¿Cuántos metros corre?',
          uk: 'Доріжка в парку має довжину {a} м. Марта пробігає {b|коло|кола|кіл}. Скільки метрів вона пробігає?',
          say: { es: '▶ Corre {n} m.', uk: '▶ Вона пробігає {n} м.' },
          range: [100, 1100],
        },
        {
          es: 'Un grupo de niños da {b} vueltas a un circuito de {a} m. ¿Cuántos metros recorren?',
          uk: 'Група дітей робить {b|коло|кола|кіл} навколо траси довжиною {a} м. Скільки метрів вони долають?',
          say: { es: '▶ Recorren {n} m.', uk: '▶ Вони долають {n} м.' },
          range: [200, 1100],
        },
        {
          es: 'En el campamento, el camino alrededor del patio mide {a} m. Cada día damos {b} vueltas para entrenar. ¿Cuántos metros corremos cada día?',
          uk: 'У таборі стежка навколо майданчика має {a} м. Щодня ми пробігаємо {b|коло|кола|кіл}. Скільки метрів ми пробігаємо щодня?',
          say: { es: '▶ Corremos {n} m cada día.', uk: '▶ Щодня ми пробігаємо {n} м.' },
          range: [100, 600],
        },
      ],
    },

    // ---- two steps ----
    {
      id: 'buy-change',
      cat: 'two',
      wordings: [
        {
          es: 'Compro {a} entradas de {b} € cada una y pago con un billete de {c} €. ¿Cuánto dinero me devuelven?',
          uk: 'Я купую {a|квиток|квитки|квитків} по {b} € і плачу купюрою {c} €. Скільки здачі мені дадуть?',
          say: { es: '▶ Me devuelven {n} €.', uk: '▶ Мені дадуть {n} € здачі.' },
          range: [5, 55],
        },
        {
          es: 'Un bocadillo cuesta {b} €. Compro {a} bocadillos para el equipo y pago con {c} €. ¿Cuánto me devuelven?',
          uk: 'Бутерброд коштує {b} €. Я купую {a|бутерброд|бутерброди|бутербродів} для команди й плачу {c} €. Скільки здачі я отримаю?',
          say: { es: '▶ Me devuelven {n} €.', uk: '▶ Я отримаю {n} € здачі.' },
          range: [4, 12],
        },
        {
          es: 'En la heladería cada ración de helado cuesta {b} €. Compramos {a} raciones y pagamos con {c} €. ¿Cuánto nos devuelven?',
          uk: 'У морозивні порція морозива коштує {b} €. Ми купуємо {a|порцію|порції|порцій} і платимо {c} €. Скільки здачі нам дадуть?',
          say: { es: '▶ Nos devuelven {n} €.', uk: '▶ Нам дадуть {n} € здачі.' },
          range: [2, 8],
        },
        {
          es: 'En la tienda del cole un cuaderno cuesta {b} €. Compro {a} cuadernos y pago con {c} €. ¿Cuánto me devuelven?',
          uk: 'У шкільній крамниці зошит коштує {b} €. Я купую {a|зошит|зошити|зошитів} і плачу {c} €. Скільки здачі я отримаю?',
          say: { es: '▶ Me devuelven {n} €.', uk: '▶ Я отримаю {n} € здачі.' },
          range: [3, 15],
        },
      ],
    },
    {
      id: 'boxes-left',
      cat: 'two',
      wordings: [
        {
          es: 'Hay {a} cajas con {b} balones cada una. Para el torneo se necesitan {c} balones. ¿Cuántos balones sobran?',
          uk: 'Є {a|коробка|коробки|коробок}, у кожній коробці — {b|м’яч|м’ячі|м’ячів}. Для турніру потрібно {c|м’яч|м’ячі|м’ячів}. Скільки м’ячів залишиться?',
          say: { es: '▶ Sobran {n} balones.', uk: '▶ Залишиться {n|м’яч|м’ячі|м’ячів}.' },
          range: [12, 200],
        },
        {
          es: 'Una tienda recibe {a} paquetes de {b} cromos. Ya ha vendido {c} cromos. ¿Cuántos cromos le quedan?',
          uk: 'Магазин отримує {a|пачку|пачки|пачок}, у кожній пачці — {b|картка|картки|карток}. Уже продано {c|картку|картки|карток}. Скільки карток залишилось?',
          say: { es: '▶ Le quedan {n} cromos.', uk: '▶ Залишилось {n|картка|картки|карток}.' },
          range: [10, 100],
        },
        {
          es: 'En la cocina del cole hay {a} bandejas con {b} pastelitos cada una. Para la fiesta se necesitan {c} pastelitos. ¿Cuántos pastelitos sobran?',
          uk: 'На шкільній кухні є {a|таця|таці|тац}, на кожній — {b|тістечко|тістечка|тістечок}. Для свята потрібно {c|тістечко|тістечка|тістечок}. Скільки тістечок залишиться?',
          say: { es: '▶ Sobran {n} pastelitos.', uk: '▶ Залишиться {n|тістечко|тістечка|тістечок}.' },
          range: [12, 60],
        },
      ],
    },
    {
      id: 'double-total',
      cat: 'two',
      wordings: [
        {
          es: 'Leo tiene {a} cromos. Su amigo tiene el doble. Primero calcula los cromos de su amigo. ¿Cuántos cromos tienen entre los dos?',
          uk: 'У Лео {a|картка|картки|карток}. У його друга вдвічі більше. Спочатку порахуй картки друга. Скільки карток у них обох разом?',
          say: { es: '▶ Entre los dos tienen {n} cromos.', uk: '▶ Разом у них {n|картка|картки|карток}.' },
          range: [12, 3000],
        },
        {
          es: 'Un camino mide {a} m. Otro camino mide el doble. Primero calcula el segundo camino. ¿Cuántos metros miden los dos caminos juntos?',
          uk: 'Одна доріжка має {a} м. Друга — удвічі довша. Спочатку порахуй другу доріжку. Скільки метрів мають обидві доріжки разом?',
          say: { es: '▶ Miden {n} m juntos.', uk: '▶ Разом {n} м.' },
          range: [50, 3000],
        },
        {
          es: 'En la granja hay {a} vacas. Hay el doble de ovejas. Primero calcula las ovejas. ¿Cuántos animales hay entre vacas y ovejas?',
          uk: 'На фермі {a|корова|корови|корів}. Овець удвічі більше. Спочатку порахуй овець. Скільки всього корів і овець разом?',
          say: { es: '▶ Hay {n} animales.', uk: '▶ Усього {n|тварина|тварини|тварин}.' },
          range: [10, 300],
        },
      ],
    },
    {
      id: 'groups-plus',
      cat: 'two',
      wordings: [
        {
          es: 'A la final van {a} autobuses con {b} niños en cada uno y {c} niños más van en coche. ¿Cuántos niños van en total?',
          uk: 'На фінал їдуть {a|автобус|автобуси|автобусів}, у кожному — {b|дитина|дитини|дітей}, і ще {c|дитина|дитини|дітей} їдуть на машинах. Скільки дітей їде всього?',
          say: { es: '▶ Van {n} niños en total.', uk: '▶ Усього їде {n|дитина|дитини|дітей}.' },
          range: [20, 55],
        },
        {
          es: 'Un colegio compra {a} cajas de {b} lápices y {c} lápices sueltos. ¿Cuántos lápices compra en total?',
          uk: 'Школа купує {a|коробку|коробки|коробок}, у кожній — {b|олівець|олівці|олівців}, і ще {c|олівець|олівці|олівців} окремо. Скільки олівців вона купує?',
          say: { es: '▶ Compra {n} lápices.', uk: '▶ Вона купує {n|олівець|олівці|олівців}.' },
          range: [12, 100],
        },
        {
          es: 'En la biblioteca hay {a} estantes con {b} libros cada uno y {c} libros más sobre la mesa. ¿Cuántos libros hay en total?',
          uk: 'У бібліотеці {a|полиця|полиці|полиць}, на кожній — {b|книжка|книжки|книжок}, і ще {c|книжка|книжки|книжок} на столі. Скільки книжок усього?',
          say: { es: '▶ Hay {n} libros en total.', uk: '▶ Усього {n|книжка|книжки|книжок}.' },
          range: [20, 100],
        },
      ],
    },
    {
      id: 'more-total',
      cat: 'two',
      wordings: [
        {
          es: 'Un camión lleva {a} kg de manzanas. Otro camión lleva {b} kg más. Primero calcula los kilos del segundo camión. ¿Cuántos kg llevan los dos camiones juntos?',
          uk: 'Одна вантажівка везе {a} кг яблук. Друга везе на {b} кг більше. Спочатку порахуй кілограми другої вантажівки. Скільки кілограмів везуть обидві вантажівки разом?',
          say: { es: '▶ Llevan {n} kg juntos.', uk: '▶ Разом вони везуть {n} кг.' },
        },
        {
          es: 'El lunes la clase leyó {a} páginas. El martes leyó {b} páginas más que el lunes. Primero calcula las páginas del martes. ¿Cuántas páginas leyó la clase entre los dos días?',
          uk: 'У понеділок клас прочитав {a|сторінку|сторінки|сторінок}. У вівторок — на {b|сторінку|сторінки|сторінок} більше, ніж у понеділок. Спочатку порахуй сторінки за вівторок. Скільки сторінок клас прочитав за два дні?',
          say: { es: '▶ Leyó {n} páginas.', uk: '▶ Клас прочитав {n|сторінку|сторінки|сторінок}.' },
          range: [150, 800],
        },
        {
          es: 'El sábado se vendieron {a} entradas para la piscina. El domingo se vendieron {b} entradas más que el sábado. Primero calcula las entradas del domingo. ¿Cuántas entradas se vendieron los dos días?',
          uk: 'У суботу в басейні продали {a|квиток|квитки|квитків}, а в неділю — на {b|квиток|квитки|квитків} більше. Спочатку порахуй квитки за неділю. Скільки квитків продали за два дні?',
          say: { es: '▶ Se vendieron {n} entradas.', uk: '▶ Продали {n|квиток|квитки|квитків}.' },
          range: [150, 2500],
        },
      ],
    },
  ];

  /** @type {any} */ (globalThis).CM_PROBLEMS = { templates };
})();
