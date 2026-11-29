/* ========== 工具 ========== */
(function () {
  'use strict';

  /* ---------- 回到顶部 ---------- */
  var getTop = document.getElementById('get-top');

  function onScroll() {
    var top = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
    getTop.style.display = top > 240 ? 'block' : 'none';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  $('#get-top').on('click', function () {
    $('body, html').animate({ scrollTop: 0 }, 800);
  });

  /* ---------- 搜索引擎配置 ---------- */
  var ENGINES = [
    { name: '百度', img: 'images/logo.jpg',   url: 'https://www.baidu.com/s?wd=' },
    { name: '谷歌', img: 'images/logo_2.jpg', url: 'https://www.google.com/search?q=' },
    { name: '必应', img: 'images/logo_3.jpg', url: 'https://cn.bing.com/search?q=' },
  ];

  var DEFAULT_SEARCH = ENGINES[0].url;
  var thisSearch = DEFAULT_SEARCH;

  /* ---------- localStorage 安全读写 ---------- */
  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { /* ignore */ }
  }

  // 恢复上次选择的搜索引擎（用 JSON 存，避免 URL 含逗号被切错）
  var savedEngine = lsGet('searchEngine');
  if (savedEngine) {
    try {
      var arr = JSON.parse(savedEngine);
      if (Array.isArray(arr) && arr.length === 2) {
        thisSearch = arr[0];
        $('.search-icon').attr('src', arr[1]);
      }
    } catch (e) { /* 旧格式忽略 */ }
  }

  // 热词开关状态
  var stopHot = lsGet('stopHot') === 'true';
  $('#hot-btn').toggleClass('off', !stopHot);   // 注意：off 表示"关闭"样式

  /* ---------- 渲染搜索引擎列表 ---------- */
  ENGINES.forEach(function (e) {
    $('<li>')
      .append($('<img>').attr('src', e.img).attr('alt', e.name))
      .append(document.createTextNode(e.name))
      .appendTo('.search-engine-list');
  });

  /* ---------- 搜索引擎悬浮/点击展开 ---------- */
  var hoverTimer = null;
  
  // 鼠标悬停
  $('.search-icon, .search-engine').hover(
    function () {
      clearTimeout(hoverTimer);
      $('.search-engine').show();
    },
    function () {
      hoverTimer = setTimeout(function() {
        $('.search-engine').hide();
      }, 200); // 200ms延迟，给鼠标留出移动过去的时间
    }
  );

  // 点击图标也能打开/关闭（移动端或触屏也能用）
  $('.search-icon').on('click', function(e) {
    e.stopPropagation();
    $('.search-engine').toggle();
  });

  // 点击页面其他地方时关闭
  $(document).on('click', function(e) {
    if (!$(e.target).closest('.search-engine').length && !$(e.target).hasClass('search-icon')) {
      $('.search-engine').hide();
    }
  });

  /* ---------- 选择搜索引擎 ---------- */
  $('.search-engine-list').on('click', 'li', function () {
    var idx = $(this).index();
    var img = $(this).find('img').attr('src');
    thisSearch = ENGINES[idx].url;
    $('.search-icon').attr('src', img);
    $('.search-engine').hide();
    lsSet('searchEngine', JSON.stringify([thisSearch, img]));
  });

  /* ---------- 热词开关 ---------- */
  $('#hot-btn').on('click', function () {
    stopHot = !stopHot;
    $(this).toggleClass('off', !stopHot);
    lsSet('stopHot', String(stopHot));
    if (!stopHot) { $('#box').hide(); $('#box ul').empty(); }
  });

  /* ---------- 清除按钮（只绑一次） ---------- */
  $('.search-clear').on('click', function () {
    $('#txt').val('').focus();
    $('#box ul').empty();
    $('#box').hide();
    $(this).hide();
  });

  /* ---------- 搜索执行 ---------- */
  function doSearch() {
    var val = $.trim($('#txt').val());
    if (!val) {
      new $.zui.Messager('请输入关键字', {
        icon: 'bell', type: 'danger', placement: 'top', close: false
      }).show();
      return;
    }
    window.open(thisSearch + encodeURIComponent(val));
    $('#box ul').empty();
    $('#box').hide();
  }
  $('#search-btn').on('click', doSearch);

  /* ---------- 热词提示（防抖 + 竞态处理 + 降级） ---------- */
  var now = -1;
  var resLength = 0;
  var hotTimer = null;
  var hotSeq = 0;

  $('#txt').on('input', function () {
    var hasVal = $(this).val() !== '';
    $('.search-clear').toggle(hasVal);
  });

  $('#txt').on('keyup', function (e) {
    if (e.keyCode === 38 || e.keyCode === 40 || e.keyCode === 13) return;

    var val = $.trim($(this).val());
    if (!val || !stopHot) {
      $('#box ul').empty();
      $('#box').hide();
      return;
    }

    clearTimeout(hotTimer);
    hotTimer = setTimeout(function () {
      var seq = ++hotSeq;
      $.ajax({
        type: 'GET',
        url: 'https://sp0.baidu.com/5a1Fazu8AA54nxGko9WTAnF6hhy/su',
        data: { wd: val },
        dataType: 'jsonp',
        jsonp: 'cb',
        timeout: 3000
      }).done(function (res) {
        if (seq !== hotSeq) return;          // 丢弃过期响应
        if (!res || !res.s || !res.s.length) {
          $('#box ul').empty(); $('#box').hide(); return;
        }
        now = -1;
        resLength = res.s.length;
        var $ul = $('#box ul').empty();
        res.s.forEach(function (item) {
          $('<li>').text(item).appendTo($ul);
        });
        $('#box').show();
      }).fail(function () {
        // 接口失效时静默降级，不弹错
        $('#box ul').empty();
        $('#box').hide();
      });
    }, 300);
  });

  /* 点击热词项 */
  $('#box').on('click', 'li', function () {
    var text = $(this).text();
    $('#txt').val(text);
    window.open(thisSearch + encodeURIComponent(text));
    $('#box ul').empty();
    $('#box').hide();
  });

  /* ---------- 上下键 + 回车 ---------- */
  $('#txt').on('keydown', function (e) {
    if (e.keyCode === 40) {               // ↓
      e.preventDefault();
      if (!resLength) return;
      now = (now + 1) % resLength;
      $('#box ul li').eq(now).addClass('current').siblings().removeClass('current');
      $(this).val($('#box ul li').eq(now).text());
    } else if (e.keyCode === 38) {        // ↑
      e.preventDefault();
      if (!resLength) return;
      now = (now - 1 + resLength) % resLength;
      $('#box ul li').eq(now).addClass('current').siblings().removeClass('current');
      $(this).val($('#box ul li').eq(now).text());
    } else if (e.keyCode === 13) {        // Enter
      doSearch();
    }
  });

})();